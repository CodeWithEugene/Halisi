// FAKE DATA. Stands in for the server's markets, trade, portfolio, receipts and Mshauri routes until they exist.
// Listing prices come from docs/evidence/divergence-2026-11-23.txt (the hour each stock's listings disagreed most),
// pulled toward their median so each stock's spread equals its average gap that week. Demo money only.
package top.codewitheugene.halisi.data

import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import top.codewitheugene.halisi.lib.Badge
import top.codewitheugene.halisi.lib.Chain
import top.codewitheugene.halisi.lib.Format
import top.codewitheugene.halisi.lib.Chain.BASE
import top.codewitheugene.halisi.lib.Chain.ROBINHOOD
import top.codewitheugene.halisi.lib.Chain.SOLANA
import top.codewitheugene.halisi.lib.Listing
import top.codewitheugene.halisi.lib.MarketHours
import top.codewitheugene.halisi.lib.RealPrice
import top.codewitheugene.halisi.lib.Side
import java.math.BigDecimal
import java.math.MathContext
import java.math.RoundingMode
import java.time.Clock
import java.time.Duration
import java.util.UUID
import kotlin.random.Random

private class Raw(val ticker: String, val name: String, val avgPct: Double, val maxPct: Double, val tags: Set<Tag>, vararg val l: Triple<String, Chain, Double>)
private fun t(sym: String, c: Chain, p: Double) = Triple(sym, c, p)

private val RAW = listOf(
    Raw("SPY", "S&P 500 ETF (SPDR)", 0.57, 1.80, setOf(Tag.ETF, Tag.KENYA), t("SPY", ROBINHOOD, 691.6707032823019), t("SPYX", SOLANA, 704.0985731678373)),
    Raw("AAPL", "Apple", 0.46, 6.49, setOf(Tag.TECH, Tag.KENYA), t("AAPLC", BASE, 351.10825698680895), t("AAPLX", SOLANA, 329.69730236030483)),
    Raw("NVDA", "NVIDIA", 1.22, 61.72, setOf(Tag.TECH, Tag.KENYA), t("NVDA", ROBINHOOD, 151.79998438433998), t("NVDAC", BASE, 151.321123586091), t("NVDAon", SOLANA, 244.71057404916596), t("NVDAX", SOLANA, 152.5213596846024)),
    Raw("TSLA", "Tesla", 0.49, 1.31, setOf(Tag.TECH, Tag.KENYA), t("TSLA", ROBINHOOD, 372.147535605758), t("TSLAC", BASE, 367.349308241759), t("TSLAX", SOLANA, 368.3316673433816)),
    Raw("QQQ", "Invesco QQQ (Nasdaq-100)", 0.40, 1.47, setOf(Tag.ETF), t("QQQ", ROBINHOOD, 635.298399763481), t("QQQX", SOLANA, 626.1054980967708)),
    Raw("MSFT", "Microsoft", 1.18, 2.82, setOf(Tag.TECH), t("MSFT", ROBINHOOD, 489.90345302147693), t("MSFTC", BASE, 500.61702028851), t("MSFTX", SOLANA, 503.69693092255494)),
    Raw("AMZN", "Amazon", 2.67, 6.72, setOf(Tag.TECH, Tag.KENYA), t("AMZN", ROBINHOOD, 262.840017186799), t("AMZNC", BASE, 264.229573193278), t("AMZNX", SOLANA, 247.59061776526835)),
    Raw("GOOGL", "Alphabet Class A", 0.92, 2.59, setOf(Tag.TECH), t("GOOGL", ROBINHOOD, 275.26920686962194), t("GOOGLC", BASE, 282.40236181427497), t("GOOGLX", SOLANA, 282.14842004357047)),
    Raw("META", "Meta Platforms", 0.46, 1.38, setOf(Tag.TECH), t("META", ROBINHOOD, 619.714408755213), t("METAC", BASE, 614.639537690484), t("METAX", SOLANA, 623.0984995784577)),
    Raw("COIN", "Coinbase", 0.46, 1.74, setOf(Tag.KENYA), t("COIN", ROBINHOOD, 112.929148369795), t("COINX", SOLANA, 111.00029811548488)),
    Raw("PLTR", "Palantir Technologies", 0.48, 1.63, setOf(Tag.TECH), t("PLTR", ROBINHOOD, 164.21556499990297), t("PLTRC", BASE, 164.174691482341), t("PLTRX", SOLANA, 161.57557676008335)),
    Raw("MU", "Micron Technology", 0.47, 1.96, setOf(Tag.TECH), t("MU", ROBINHOOD, 711.4711429332599), t("MUC", BASE, 697.7941004564699)),
    Raw("SNDK", "Sandisk Corporation", 4.09, 51.64, setOf(Tag.TECH), t("SNDK", ROBINHOOD, 649.014753035532), t("SNDKC", BASE, 639.365015778602), t("SNDKX", SOLANA, 969.5061411957762)),
    Raw("MSTR", "Strategy Inc.", 0.51, 1.76, emptySet(), t("MSTR", ROBINHOOD, 91.76763574468859), t("MSTRC", BASE, 90.17930643511389), t("MSTRX", SOLANA, 90.60557426835523)),
    Raw("GME", "GameStop", 1.07, 3.24, emptySet(), t("GME", ROBINHOOD, 25.965464572782096), t("GMEX", SOLANA, 26.805672530656604)),
    Raw("CRCL", "Circle Internet Group", 0.28, 1.10, setOf(Tag.KENYA), t("CRCL", ROBINHOOD, 49.5876301451586), t("CRCLX", SOLANA, 50.13242336457912)),
    Raw("SPCX", "SpaceX", 0.72, 1.95, emptySet(), t("SPCXC", BASE, 140.850813839838), t("SPCXX", SOLANA, 143.5945660397368)),
)

/** [seed] fills demo mode with three weeks of history (deposits, trades, a withdrawal, a Mshauri plan). */
private val WHY = mapOf(
    "SPY" to ("The whole U.S. market in one: 500 companies." to "Soko lote la Marekani kwa moja: kampuni 500."),
    "QQQ" to ("100 big tech-heavy companies for growth." to "Kampuni 100 kubwa za teknolojia kwa ukuaji."),
    "AAPL" to ("One company you know, kept small." to "Kampuni moja unayoijua, kwa kiasi kidogo."),
)
private val RISKS = listOf(
    "Prices can fall. You can lose money." to "Bei zinaweza kushuka. Unaweza kupoteza pesa.",
    "Tokenized stocks track a share; they aren't the share itself." to "Hisa za kidijitali hufuata bei ya hisa; si hisa yenyewe.",
    "Weekend prices can drift from Monday's open." to "Bei za wikendi zinaweza kutofautiana na za Jumatatu soko likifunguliwa.",
)
private const val SEED_PLAN = "demo-plan"

class FakeHalisiData(private val clock: Clock = Clock.systemUTC(), private val latencyMs: Long = 350, seed: Boolean = true) : HalisiData {
    override val isFake = true
    /** Set by the app: true while the UI is in Kiswahili, so sample text matches the language. */
    var swahili: () -> Boolean = { false }
    private val mc = MathContext(12, RoundingMode.HALF_EVEN)
    private val acct = MutableStateFlow(if (seed) Account(demoCash = BigDecimal.ZERO) else Account())
    override val account: StateFlow<Account> = acct
    private val watch = MutableStateFlow(setOf("AAPL", "SPY"))
    override val watchlist: StateFlow<Set<String>> = watch
    private val planList = MutableStateFlow<List<Plan>>(emptyList())
    override val plans: StateFlow<List<Plan>> = planList

    /** Max per trade while Halisi is a prototype (screens.md S11). */
    val tradeCap = BigDecimal("25.00")
    val minimum = BigDecimal("1.00")
    val fee = BigDecimal("0.00")

    private fun listingsOf(r: Raw): List<Listing> {
        val raw = r.l.map { Listing(it.first, it.second, BigDecimal(it.third)) }
        val med = RealPrice.median(raw.map { it.price })
        val k = BigDecimal(r.avgPct / r.maxPct)
        return raw.map { it.copy(price = (med + (it.price - med).multiply(k, mc)).setScale(2, RoundingMode.HALF_EVEN)) }
    }

    private fun build(r: Raw): Stock {
        val open = MarketHours.status(clock.instant()).open
        val change = Random(r.ticker.hashCode()).nextDouble(-2.5, 2.5)
        return Stock(r.ticker, r.name, r.tags, listingsOf(r), change, RealPrice.check(listingsOf(r), open))
    }

    override suspend fun stocks(): List<Stock> { delay(latencyMs); return RAW.map(::build) }

    override suspend fun stock(ticker: String): Stock {
        delay(latencyMs)
        return RAW.firstOrNull { it.ticker == ticker }?.let(::build) ?: throw ApiException("not_found", "We couldn't find that stock.", status = 404)
    }

    override suspend fun chart(ticker: String, range: Range): List<Double> {
        val end = stock(ticker).price.toDouble()
        val n = when (range) { Range.D1 -> 48; Range.W1 -> 56; Range.M1 -> 60; Range.Y1 -> 52 }
        val vol = when (range) { Range.D1 -> 0.002; Range.W1 -> 0.005; Range.M1 -> 0.01; Range.Y1 -> 0.03 }
        val rnd = Random((ticker + range).hashCode())
        val pts = DoubleArray(n); pts[n - 1] = end
        for (i in n - 2 downTo 0) pts[i] = pts[i + 1] * (1 + rnd.nextDouble(-vol, vol))
        return pts.toList()
    }

    override fun toggleWatch(ticker: String) = watch.update { if (ticker in it) it - ticker else it + ticker }

    override suspend fun quote(ticker: String, side: Side, usd: BigDecimal): Quote {
        val s = stock(ticker).let { it.copy(check = RealPrice.check(it.listings, MarketHours.status(clock.instant()).open, side)) }
        if (usd < minimum) throw ApiException("amount_below_minimum", "The smallest trade is $1.", status = 400)
        val a = acct.value
        val issues = buildList {
            if (side == Side.BUY && usd > a.cash) add("insufficient_balance")
            if (side == Side.SELL && usd > (a.holdings.firstOrNull { it.ticker == ticker && it.mode == a.mode }?.value ?: BigDecimal.ZERO)) add("insufficient_shares")
        }
        val fill = s.check.chosen.listing.price
        val bps = s.check.chosen.deviationPct * 100
        return Quote(UUID.randomUUID().toString(), s, side, usd, usd.divide(fill, 8, RoundingMode.DOWN), fill, bps, fee, a.mode, issues,
            clock.instant().plus(Duration.ofSeconds(105)))
    }

    override suspend fun execute(quote: Quote): Receipt {
        delay(latencyMs)
        if (clock.instant().isAfter(quote.expiresAt)) throw ApiException("quote_stale", "The price moved. Here's the new one.", status = 409)
        if (quote.issues.isNotEmpty()) throw ApiException("insufficient_balance", "Not enough money for this trade.", status = 422)
        if (quote.mode != Mode.DEMO) throw ApiException("live_disabled", "Only demo trades work in this prototype.", status = 403)
        val s = quote.stock
        val r = Receipt(
            id = "HL-" + quote.id.take(8).uppercase(), ticker = s.ticker, name = s.name, side = quote.side, usd = quote.usd,
            shares = quote.shares, fillPrice = quote.fillPrice, slippageBps = quote.bps, fee = quote.fee, listing = quote.listing,
            snapshot = s.listings, savedUsd = (s.check.priciest - quote.fillPrice).multiply(quote.shares, mc).setScale(2, RoundingMode.HALF_EVEN).max(BigDecimal.ZERO),
            time = clock.instant(), txUrl = null, mode = quote.mode,
        )
        acct.update { a -> applyFill(a, r) }
        return r
    }

    private fun applyFill(a: Account, r: Receipt): Account {
        val sign = if (r.side == Side.BUY) BigDecimal.ONE else BigDecimal.ONE.negate()
        val old = a.holdings.firstOrNull { it.ticker == r.ticker && it.mode == r.mode }
        val shares = (old?.shares ?: BigDecimal.ZERO) + r.shares.multiply(sign)
        val cost = if (r.side == Side.BUY) (old?.cost ?: BigDecimal.ZERO) + r.usd
        else (old?.cost ?: BigDecimal.ZERO).multiply(shares.divide(old!!.shares, mc), mc).setScale(2, RoundingMode.HALF_EVEN)
        val realized = if (r.side == Side.SELL) a.realized + r.usd - (old!!.cost - cost) else a.realized
        val holding = Holding(r.ticker, r.name, shares, cost, shares.multiply(r.fillPrice, mc).setScale(2, RoundingMode.HALF_EVEN), r.listing, r.mode)
        val holdings = a.holdings.filterNot { it === old } + listOfNotNull(holding.takeIf { it.shares.signum() > 0 })
        val act = Activity(r.id, if (r.side == Side.BUY) ActivityKind.BUY else ActivityKind.SELL, r.name, r.usd, r.time, "settled", r.id, r.mode)
        return a.copy(
            demoCash = a.demoCash - r.usd.multiply(sign), holdings = holdings, activity = listOf(act) + a.activity,
            receipts = a.receipts + (r.id to r), realized = realized,
        )
    }

    private fun cashMove(kind: ActivityKind, title: String, usd: BigDecimal, daysAgo: Double, mode: Mode = acct.value.mode) {
        val sign = if (kind == ActivityKind.WITHDRAWAL) BigDecimal.ONE.negate() else BigDecimal.ONE
        val act = Activity("${kind.name.take(2)}-" + UUID.randomUUID().toString().take(6).uppercase(), kind, title, usd, ago(daysAgo),
            if (kind == ActivityKind.WITHDRAWAL) "sent" else "received", null, mode)
        acct.update { a -> if (mode == Mode.LIVE) a.copy(liveCash = a.liveCash + usd.multiply(sign), activity = listOf(act) + a.activity)
            else a.copy(demoCash = a.demoCash + usd.multiply(sign), activity = listOf(act) + a.activity) }
    }

    private fun ago(days: Double) = clock.instant().minusSeconds((days * 86_400).toLong())

    /** A past demo fill at [factor] × today's price, so the history shows gains and losses. */
    private fun pastFill(ticker: String, side: Side, usd: String, daysAgo: Double, factor: Double) {
        val s = build(RAW.first { it.ticker == ticker })
        val k = BigDecimal(factor)
        val snapshot = s.listings.map { it.copy(price = it.price.multiply(k, mc).setScale(2, RoundingMode.HALF_EVEN)) }
        val check = RealPrice.check(snapshot, true, side)
        val fill = check.chosen.listing.price
        val amount = BigDecimal(usd)
        val shares = amount.divide(fill, 8, RoundingMode.DOWN)
        val r = Receipt("HL-" + UUID.nameUUIDFromBytes("$ticker$daysAgo".toByteArray()).toString().take(8).uppercase(), s.ticker, s.name, side, amount, shares,
            fill, check.chosen.deviationPct * 100, fee, check.chosen.listing, snapshot,
            (check.priciest - fill).multiply(shares, mc).setScale(2, RoundingMode.HALF_EVEN).max(BigDecimal.ZERO), ago(daysAgo), null, Mode.DEMO)
        acct.update { a -> applyFill(a, r) }
    }

    init {
        if (seed) {
            cashMove(ActivityKind.DEPOSIT, "Halisi", BigDecimal("1000.00"), 21.0)
            pastFill("SPY", Side.BUY, "25.00", 20.2, 0.962)
            pastFill("AAPL", Side.BUY, "20.00", 19.1, 0.948)
            cashMove(ActivityKind.FAMILY, "Wanjiku", BigDecimal("50.00"), 17.3)
            val plan = seededPlan()
            planList.value = listOf(plan)
            acct.update { it.copy(activity = listOf(Activity("PL-DEMO1", ActivityKind.PLAN, plan.goal, BigDecimal("20.00"), ago(16.0), "approved", null, Mode.DEMO, plan.id)) + it.activity) }
            pastFill("SPY", Side.BUY, "12.00", 15.99, 0.971)
            pastFill("QQQ", Side.BUY, "5.00", 15.98, 0.975)
            pastFill("AAPL", Side.BUY, "3.00", 15.97, 0.958)
            pastFill("NVDA", Side.BUY, "15.00", 13.2, 1.064)
            pastFill("AAPL", Side.SELL, "8.00", 11.1, 1.012)
            cashMove(ActivityKind.DEPOSIT, "M-Pesa", BigDecimal("30.00"), 9.4)
            pastFill("TSLA", Side.BUY, "10.00", 7.2, 0.931)
            cashMove(ActivityKind.WITHDRAWAL, "Solana", BigDecimal("20.00"), 5.1)
            pastFill("COIN", Side.BUY, "10.00", 3.3, 1.041)
            pastFill("NVDA", Side.SELL, "5.00", 2.2, 1.018)
            pastFill("AMZN", Side.BUY, "12.00", 1.1, 0.987)
        }
    }

    override fun receipt(id: String) = acct.value.receipts[id]

    override suspend fun plan(goal: String): Plan {
        delay(latencyMs * 3)
        val text = goal.trim()
        if (text.length < 3) throw ApiException("bad_request", "Tell Mshauri a little more about your goal.", status = 400)
        val amount = Regex("""\$?\s?(\d{1,4})""").find(text)?.groupValues?.get(1)?.toBigDecimal()?.min(tradeCap) ?: BigDecimal("10")
        val sw = Regex("""(?i)\b(nataka|kuanza|kwa|na)\b""").containsMatchIn(text)
        val stocks = RAW.map(::build).associateBy { it.ticker }
        val split = listOf("SPY" to 60, "QQQ" to 25, "AAPL" to 15)
            .filter { stocks.getValue(it.first).check.badge != Badge.DIFFER } // Mshauri never suggests a 🔴 stock
        val orders = split.map { (tk, pct) ->
            PlanOrder(tk, amount.multiply(BigDecimal(pct)).divide(BigDecimal(100), 2, RoundingMode.DOWN).max(minimum), stocks.getValue(tk).check.badge)
        }
        val p = planOf(UUID.randomUUID().toString().take(8), text, amount, sw || swahili(), split, orders, clock.instant().plus(Duration.ofMinutes(10)), null)
        planList.update { listOf(p) + it }
        return p
    }

    override fun planById(id: String) = if (id == SEED_PLAN) seededPlan() else planList.value.firstOrNull { it.id == id }

    private fun planOf(id: String, goal: String, amount: BigDecimal, sw: Boolean, split: List<Pair<String, Int>>, orders: List<PlanOrder>, expiresAt: java.time.Instant, approvedAt: java.time.Instant?) = Plan(
        id = id, goal = goal,
        summary = if (sw) "Anza na ${Format.usd(amount)} kwenye fedha pana, kisha ongeza kidogo kila mwezi." else "Start with ${Format.usd(amount)} in broad funds, then add a little each month.",
        horizon = if (sw) "Miaka 3 au zaidi" else "3 years or more", risk = if (sw) "Wastani" else "Medium",
        allocations = split.map { (tk, pct) -> WHY.getValue(tk).let { Allocation(tk, pct, if (sw) it.second else it.first) } },
        risks = RISKS.map { if (sw) it.second else it.first }, orders = orders, expiresAt = expiresAt, approvedAt = approvedAt,
    )

    /** The sample plan approved 16 days ago, in the UI's current language. */
    private fun seededPlan(): Plan {
        val sw = swahili()
        return planOf(SEED_PLAN, if (sw) "Nianze na \$20 kwa muda mrefu" else "Start with \$20 for the long run", BigDecimal("20.00"), sw,
            listOf("SPY" to 60, "QQQ" to 25, "AAPL" to 15),
            listOf(PlanOrder("SPY", BigDecimal("12.00"), Badge.CHECK), PlanOrder("QQQ", BigDecimal("5.00"), Badge.REAL), PlanOrder("AAPL", BigDecimal("3.00"), Badge.REAL)),
            ago(16.0), ago(16.0))
    }

    override suspend fun simulateDeposit(usdc: BigDecimal) {
        delay(latencyMs)
        cashMove(ActivityKind.DEPOSIT, "USDC", usdc, 0.0)
    }
}

