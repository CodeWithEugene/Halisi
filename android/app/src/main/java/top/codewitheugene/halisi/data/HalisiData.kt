// What the screens need from the backend. RealHalisiData implements it on the server's /api routes.
package top.codewitheugene.halisi.data

import kotlinx.coroutines.flow.StateFlow
import kotlinx.serialization.json.JsonObject
import top.codewitheugene.halisi.lib.Badge
import top.codewitheugene.halisi.lib.Listing
import top.codewitheugene.halisi.lib.PriceCheck
import top.codewitheugene.halisi.lib.Side
import java.math.BigDecimal
import java.time.Instant

enum class Mode { DEMO, LIVE }
enum class Tag { ETF, TECH, KENYA }
enum class Range { D1, W1, M1, Y1 }

data class Stock(
    val ticker: String, val name: String, val tags: Set<Tag>,
    val listings: List<Listing>, val changePct: Double, val check: PriceCheck,
    /** The server's one-line reason for the chosen listing. */
    val reason: String,
) {
    val price: BigDecimal get() = check.realPrice
}

/** A server preview (S12). [asked] is the amount the person typed, kept for a fresh preview when this one expires. */
data class Quote(
    val id: String, val ticker: String, val name: String, val side: Side, val usd: BigDecimal, val shares: BigDecimal,
    val fillPrice: BigDecimal, val reference: BigDecimal, val bps: Double, val fee: BigDecimal, val mode: Mode,
    val listing: Listing, val reason: String, val badge: Badge, val estimated: Boolean,
    val issues: List<String>, val expiresAt: Instant, val approve: JsonObject?, val asked: BigDecimal, val planId: String?,
) {
    val needsAck: Boolean get() = badge == Badge.DIFFER || badge == Badge.CLOSED
}

/** One listing price on a receipt. [stale] prices are shown but were not compared. */
data class ReceiptListing(val symbol: String, val chain: String, val price: BigDecimal, val stale: Boolean)

data class Receipt(
    val id: String, val ticker: String, val name: String, val side: Side, val usd: BigDecimal, val shares: BigDecimal,
    val fillPrice: BigDecimal, val reference: BigDecimal, val referenceFrom: String, val quotedAt: Instant?,
    val slippageBps: Double, val fee: BigDecimal, val listing: Listing, val route: String,
    val snapshot: List<ReceiptListing>, val savedUsd: BigDecimal, val time: Instant, val txUrl: String?, val mode: Mode,
    val estimated: Boolean,
) {
    val shareUrl: String get() = "https://halisi.codewitheugene.top/app/r/$id"
}

/** Live holdings have no cost basis from True Markets, so [cost] is null there. */
data class Holding(
    val ticker: String, val name: String, val shares: BigDecimal, val cost: BigDecimal?,
    val value: BigDecimal, val changePct: Double,
) {
    val pnl: BigDecimal? get() = cost?.let { value - it }
}

data class Portfolio(
    val mode: Mode = Mode.DEMO, val cash: BigDecimal = BigDecimal.ZERO, val total: BigDecimal = BigDecimal.ZERO,
    val invested: BigDecimal = BigDecimal.ZERO, val unrealized: BigDecimal = BigDecimal.ZERO,
    val realized: BigDecimal = BigDecimal.ZERO, val today: BigDecimal = BigDecimal.ZERO, val holdings: List<Holding> = emptyList(),
)

enum class ActivityKind { BUY, SELL, DEPOSIT }
/** [usd] is null while an order has no fill yet. [receiptId] is the receipt's public id. */
data class Activity(
    val id: String, val kind: ActivityKind, val title: String, val usd: BigDecimal?,
    val time: Instant, val status: String, val receiptId: String?, val mode: Mode,
)

/** The signed-in person's current mode, its portfolio and the latest activity. */
data class Account(val portfolio: Portfolio = Portfolio(), val activity: List<Activity> = emptyList()) {
    val mode: Mode get() = portfolio.mode
    val cash: BigDecimal get() = portfolio.cash
    val holdings: List<Holding> get() = portfolio.holdings
}

/** USDC per chain is null when True Markets balances can't be read; the addresses still work. */
data class Funding(val wallets: List<Wallet>, val solana: BigDecimal?, val base: BigDecimal?, val total: BigDecimal?)

/** An M-Pesa → PayPal → USDC top-up through True Markets (POST /fund/ramps). */
data class Ramp(val id: String, val status: String, val usd: BigDecimal, val usdc: BigDecimal?, val failureReason: String?)

data class Allocation(val ticker: String, val pct: Int, val why: String)
data class PlanOrder(val ticker: String, val usd: BigDecimal, val badge: Badge)
data class Plan(
    val id: String, val goal: String, val summary: String, val horizon: String, val risk: String,
    val allocations: List<Allocation>, val risks: List<String>, val orders: List<PlanOrder>, val expiresAt: Instant,
    val disclaimer: String,
)
data class PlanSummary(val id: String, val goal: String, val summary: String)

/** Server error shape `{ error: { code, message, requestId } }` (UI/states.md). */
class ApiException(val code: String, override val message: String, val requestId: String? = null, val status: Int = 0) :
    Exception(message)

interface HalisiData {
    val account: StateFlow<Account>
    val watchlist: StateFlow<Set<String>>
    /** Re-reads the portfolio and activity for the current mode. Does nothing without a wallet. */
    suspend fun refresh()

    suspend fun stocks(): List<Stock>
    /** U.S. market open now, and when that next changes. */
    suspend fun marketHours(): Pair<Boolean, Instant>
    suspend fun stock(ticker: String): Stock
    suspend fun chart(ticker: String, range: Range): List<Double>
    fun toggleWatch(ticker: String)

    suspend fun portfolio(mode: Mode): Portfolio
    suspend fun fund(): Funding
    /** The server refuses live with no USDC (`no_funds`). */
    suspend fun setMode(mode: Mode)
    /** Starts a top-up of [usd] ($5 to $500) with PAYPAL or GOOGLE_PAY; returns its id and the payment page. */
    suspend fun startRamp(usd: String, method: String): Pair<String, String>
    suspend fun ramp(id: String): Ramp

    suspend fun quote(ticker: String, side: Side, usd: BigDecimal, planId: String? = null): Quote
    /** Approves with the passkey and places the trade. [onStep] gets 2 once signed, 3 once sent. Never retries execute. */
    suspend fun execute(activity: android.app.Activity, quote: Quote, onStep: (Int) -> Unit): Receipt
    suspend fun receipt(id: String): Receipt

    suspend fun plan(goal: String): Plan
    suspend fun plans(): List<PlanSummary>
    suspend fun planById(id: String): Plan
}
