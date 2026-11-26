// HalisiData on the real server (/api), mirroring the web client (client/src/pages/Trade.tsx and friends).
package top.codewitheugene.halisi.data

import android.content.SharedPreferences
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query
import top.codewitheugene.halisi.lib.Side
import java.math.BigDecimal
import java.math.RoundingMode

interface HalisiApi {
    @GET("markets") suspend fun markets(): MarketsDto
    @GET("market-hours") suspend fun hours(): HoursDto
    @GET("markets/{t}") suspend fun stock(@Path("t") ticker: String): SnapshotDto
    @GET("markets/{t}/chart") suspend fun chart(@Path("t") ticker: String, @Query("range") range: String): ChartDto
    @GET("portfolio") suspend fun portfolio(@Query("mode") mode: String?): PortfolioDto
    @GET("activity") suspend fun activity(): ActivityDto
    @GET("fund") suspend fun fund(): FundDto
    @POST("fund/ramps") suspend fun startRamp(@Body body: JsonObject): RampStartDto
    @GET("fund/ramps/{id}") suspend fun ramp(@Path("id") id: String): RampDto
    @POST("account/mode") suspend fun setMode(@Body body: JsonObject): JsonObject
    @POST("trade/preview") suspend fun preview(@Body body: JsonObject): PreviewDto
    @POST("trade/demo") suspend fun demo(@Body body: JsonObject): OrderDto
    @POST("trade/orders") suspend fun place(@Body body: JsonObject): PlacedDto
    @POST("trade/orders/{id}/execute") suspend fun execute(@Path("id") id: String, @Body body: JsonObject): OrderDto
    @GET("trade/orders/{id}") suspend fun order(@Path("id") id: String): OrderDto
    @GET("receipts/{id}") suspend fun receipt(@Path("id") id: String): ReceiptDto
    @POST("mshauri/plan") suspend fun plan(@Body body: JsonObject): PlanDto
    @GET("mshauri/plans") suspend fun plans(): List<PlanSummaryDto>
    @GET("mshauri/plans/{id}") suspend fun planById(@Path("id") id: String): PlanDto
}

private val FINAL = setOf("complete", "failed", "canceled")

class RealHalisiData(
    private val api: HalisiApi,
    private val signer: Signer,
    private val prefs: SharedPreferences,
    /** False while browsing without a wallet: account routes need a passkey session. */
    private val hasWallet: () -> Boolean,
) : HalisiData {
    private val acct = MutableStateFlow(Account())
    override val account: StateFlow<Account> = acct
    private val watch = MutableStateFlow(prefs.getStringSet("watchlist", null)?.toSet() ?: setOf("SPY", "AAPL"))
    override val watchlist: StateFlow<Set<String>> = watch
    /** Receipts this session already holds, so the receipt screen opens without a round trip. */
    private val receipts = mutableMapOf<String, Receipt>()

    private suspend fun <T> mine(block: suspend () -> T): T {
        if (!hasWallet()) throw ApiException(WALLET_NEEDED, "Create a wallet or sign in to use this. Demo trades use your passkey too.")
        return api(block)
    }

    override suspend fun refresh() {
        if (!hasWallet()) { acct.value = Account(); return }
        coroutineScope {
            val p = async { api { api.portfolio(null) }.toDomain() }
            val a = async { api { api.activity() }.items.map { it.toDomain() } }
            acct.value = Account(p.await(), a.await())
        }
    }

    override suspend fun stocks() = api { api.markets() }.stocks.map { it.toDomain() }
    override suspend fun marketHours() = api { api.hours() }.let { it.open to java.time.Instant.parse(it.nextChange) }
    override suspend fun stock(ticker: String) = api { api.stock(ticker) }.toDomain()
    override suspend fun chart(ticker: String, range: Range): List<Double> {
        val r = when (range) { Range.D1 -> "1D"; Range.W1 -> "1W"; Range.M1 -> "1M"; Range.Y1 -> "1Y" }
        return api { api.chart(ticker, r) }.points.mapNotNull { it.close.toDoubleOrNull() } // display only
    }

    override fun toggleWatch(ticker: String) {
        watch.update { if (ticker in it) it - ticker else it + ticker }
        prefs.edit().putStringSet("watchlist", watch.value).apply()
    }

    override suspend fun portfolio(mode: Mode) = mine { api.portfolio(mode.name.lowercase()) }.toDomain()

    override suspend fun fund(): Funding {
        val f = mine { api.fund() }
        return Funding(f.wallets, f.usdc?.solana?.let(::BigDecimal), f.usdc?.base?.let(::BigDecimal), f.usdc?.total?.let(::BigDecimal))
    }

    override suspend fun setMode(mode: Mode) {
        mine { api.setMode(buildJsonObject { put("mode", mode.name.lowercase()) }) }
        refresh()
    }

    override suspend fun startRamp(usd: String, method: String) =
        mine { api.startRamp(buildJsonObject { put("amountUsd", usd); put("method", method); put("channel", "android") }) }.let { it.id to it.redirectUrl }

    override suspend fun ramp(id: String) =
        mine { api.ramp(id) }.let { Ramp(it.id, it.status, BigDecimal(it.amountUsd), it.usdc?.let(::BigDecimal), it.failureReason) }

    override suspend fun quote(ticker: String, side: Side, usd: BigDecimal, planId: String?): Quote {
        val body = buildJsonObject {
            put("ticker", ticker); put("side", side.name.lowercase()); put("amountUsd", usd.setScale(2, RoundingMode.DOWN).toPlainString())
            planId?.let { put("planId", it) }
        }
        return mine { api.preview(body) }.toDomain(usd, planId)
    }

    override suspend fun execute(activity: android.app.Activity, quote: Quote, onStep: (Int) -> Unit): Receipt {
        val r = if (quote.mode == Mode.DEMO) {
            val response = signer.assert(activity, quote.approve ?: throw ApiException("bad_request", "This preview can't be approved. Try again."))
            onStep(2)
            mine { api.demo(buildJsonObject { put("previewId", quote.id); put("response", response) }) }.also { onStep(3) }
        } else live(activity, quote, onStep)
        val receipt = r.receipt?.takeIf { r.status == "complete" }?.toDomain()
            ?: throw ApiException("order_failed", r.failureReason ?: "The order didn't complete. Nothing was charged unless your activity shows it.", r.orderId)
        receipts[receipt.id] = receipt
        runCatching { refresh() }
        return receipt
    }

    /** Create the order, stamp every payload in order, execute once, then read the order until it's final. */
    private suspend fun live(activity: android.app.Activity, quote: Quote, onStep: (Int) -> Unit): OrderDto {
        val placed = mine { api.place(buildJsonObject { put("previewId", quote.id) }) }
        val signatures = placed.payloads.map { signer.stamp(activity, it) }
        onStep(2)
        var o = try {
            mine { api.execute(placed.orderId, JsonObject(mapOf("signatures" to JsonArray(signatures.map(::JsonPrimitive))))) }
        } catch (e: ApiException) {
            // Unknown outcome: the order may have gone through, so read it instead of executing again.
            if (e.code != "offline" && e.code != "server" && e.status < 500) throw e
            mine { api.order(placed.orderId) }
        }
        onStep(3)
        // shortcut: 40 reads 3 s apart (about 2 minutes); the server's /trade rate limit is 30 a minute per IP.
        repeat(40) {
            if (o.status in FINAL) return o
            delay(3_000)
            o = mine { api.order(placed.orderId) }
        }
        return o
    }

    override suspend fun receipt(id: String) = receipts[id] ?: api { api.receipt(id) }.toDomain().also { receipts[id] = it }

    override suspend fun plan(goal: String) = mine { api.plan(buildJsonObject { put("goal", goal.trim()) }) }.toDomain()
    override suspend fun plans() = mine { api.plans() }.map { PlanSummary(it.id, it.goal, it.summary) }
    override suspend fun planById(id: String) = mine { api.planById(id) }.toDomain()

    companion object { const val WALLET_NEEDED = "wallet_needed" }
}
