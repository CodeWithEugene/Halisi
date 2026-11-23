// What the screens need from the backend. FakeHalisiData implements it today; a Retrofit version drops in
// when the server's markets, trade, portfolio, receipts and Mshauri routes exist.
package top.codewitheugene.halisi.data

import kotlinx.coroutines.flow.StateFlow
import top.codewitheugene.halisi.lib.Badge
import top.codewitheugene.halisi.lib.Listing
import top.codewitheugene.halisi.lib.PriceCheck
import top.codewitheugene.halisi.lib.Side
import java.math.BigDecimal
import java.time.Instant

enum class Mode { DEMO, PAPER, LIVE }
enum class Tag { ETF, TECH, KENYA }
enum class Range { D1, W1, M1, Y1 }

data class Stock(
    val ticker: String, val name: String, val tags: Set<Tag>,
    val listings: List<Listing>, val changePct: Double, val check: PriceCheck,
) {
    val price: BigDecimal get() = check.realPrice
}

data class Quote(
    val id: String, val stock: Stock, val side: Side, val usd: BigDecimal, val shares: BigDecimal,
    val fillPrice: BigDecimal, val bps: Double, val fee: BigDecimal, val mode: Mode,
    val issues: List<String>, val expiresAt: Instant,
) {
    val listing: Listing get() = stock.check.chosen.listing
    val needsAck: Boolean get() = stock.check.badge == Badge.DIFFER || stock.check.badge == Badge.CLOSED
}

data class Receipt(
    val id: String, val ticker: String, val name: String, val side: Side, val usd: BigDecimal, val shares: BigDecimal,
    val fillPrice: BigDecimal, val slippageBps: Double, val fee: BigDecimal, val listing: Listing,
    val snapshot: List<Listing>, val savedUsd: BigDecimal, val time: Instant, val txUrl: String?, val mode: Mode,
)

data class Holding(
    val ticker: String, val name: String, val shares: BigDecimal, val cost: BigDecimal,
    val value: BigDecimal, val listing: Listing, val mode: Mode,
) {
    val pnl: BigDecimal get() = value - cost
}

enum class ActivityKind { BUY, SELL, DEPOSIT, FAMILY, WITHDRAWAL, PLAN }
data class Activity(
    val id: String, val kind: ActivityKind, val title: String, val usd: BigDecimal,
    val time: Instant, val status: String, val receiptId: String?, val mode: Mode, val planId: String? = null,
)

data class Account(
    val mode: Mode = Mode.DEMO,
    val demoCash: BigDecimal = BigDecimal("1000.00"),
    val liveCash: BigDecimal = BigDecimal.ZERO,
    val holdings: List<Holding> = emptyList(),
    val activity: List<Activity> = emptyList(),
    val receipts: Map<String, Receipt> = emptyMap(),
    val realized: BigDecimal = BigDecimal.ZERO,
) {
    val cash: BigDecimal get() = if (mode == Mode.LIVE) liveCash else demoCash
}

data class Allocation(val ticker: String, val pct: Int, val why: String)
data class PlanOrder(val ticker: String, val usd: BigDecimal, val badge: Badge)
data class Plan(
    val id: String, val goal: String, val summary: String, val horizon: String, val risk: String,
    val allocations: List<Allocation>, val risks: List<String>, val orders: List<PlanOrder>, val expiresAt: Instant,
    /** Set once the person approved the plan's orders; the plan is then history, not an offer. */
    val approvedAt: Instant? = null,
)

/** Server error shape `{ error: { code, message, requestId } }` (UI/states.md). */
class ApiException(val code: String, override val message: String, val requestId: String? = null, val status: Int = 0) :
    Exception(message)

interface HalisiData {
    /** True for the labelled fake implementation; screens show a "Sample data" note. */
    val isFake: Boolean
    val account: StateFlow<Account>
    val watchlist: StateFlow<Set<String>>

    suspend fun stocks(): List<Stock>
    suspend fun stock(ticker: String): Stock
    suspend fun chart(ticker: String, range: Range): List<Double>
    fun toggleWatch(ticker: String)

    suspend fun quote(ticker: String, side: Side, usd: BigDecimal): Quote
    /** Throws [ApiException] `quote_stale` when the quote expired before approval. */
    suspend fun execute(quote: Quote): Receipt
    fun receipt(id: String): Receipt?

    suspend fun plan(goal: String): Plan
    val plans: StateFlow<List<Plan>>
    fun planById(id: String): Plan?

    /** Demo only: pretend a USDC deposit landed so the funding flow can be shown without money. */
    suspend fun simulateDeposit(usdc: BigDecimal)
}
