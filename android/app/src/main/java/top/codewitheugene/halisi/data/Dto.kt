// Server JSON shapes (server/src/routes, services/trading.ts, services/receipts.ts, ai/guard.ts) and their mapping to
// domain types. Amounts arrive as decimal strings and become BigDecimal, never Double.
package top.codewitheugene.halisi.data

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import top.codewitheugene.halisi.lib.Badge
import top.codewitheugene.halisi.lib.Chain
import top.codewitheugene.halisi.lib.Listing
import top.codewitheugene.halisi.lib.ListingCheck
import top.codewitheugene.halisi.lib.PriceCheck
import top.codewitheugene.halisi.lib.Side
import top.codewitheugene.halisi.lib.Why
import java.math.BigDecimal
import java.math.MathContext
import java.time.Instant

@Serializable data class CheckedListingDto(val assetId: String, val symbol: String, val chain: String, val price: String, val deviationBps: Double = 0.0, val outlier: Boolean = false)
@Serializable data class CheckDto(val consensus: String, val badge: String, val listings: List<CheckedListingDto> = emptyList(), val chosen: String? = null, val reason: String = "")
@Serializable data class SnapshotDto(val ticker: String, val name: String, val tags: List<String> = emptyList(), val changePct: Double = 0.0, val check: CheckDto)
@Serializable data class MarketsDto(val stocks: List<SnapshotDto>)
@Serializable data class HoursDto(val open: Boolean, val nextChange: String)
@Serializable data class PointDto(val close: String)
@Serializable data class ChartDto(val points: List<PointDto> = emptyList())

@Serializable data class HoldingDto(val ticker: String, val name: String, val qty: String, val value: String, val cost: String? = null, val changePct: Double = 0.0)
@Serializable data class PortfolioDto(
    val mode: String, val cash: String, val total: String, val invested: String, val unrealized: String, val realized: String,
    val today: String, val holdings: List<HoldingDto> = emptyList(),
)
@Serializable data class ActivityItemDto(
    val kind: String, val id: String, val publicId: String? = null, val mode: String? = null, val ticker: String? = null,
    val chain: String? = null, val status: String, val amountUsd: String? = null, val at: String,
)
@Serializable data class ActivityDto(val items: List<ActivityItemDto> = emptyList())
@Serializable data class UsdcDto(val solana: String, val base: String, val total: String)
@Serializable data class FundDto(val wallets: List<Wallet> = emptyList(), val usdc: UsdcDto? = null)

@Serializable data class RampStartDto(val id: String, val redirectUrl: String)
@Serializable data class RampDto(val id: String, val status: String, val amountUsd: String, val usdc: String? = null, val failureReason: String? = null)

@Serializable data class PreviewListingDto(val symbol: String, val chain: String, val reason: String = "")
@Serializable data class PreviewDto(
    val previewId: String, val mode: String, val ticker: String, val name: String, val side: String, val estimated: Boolean = false,
    val amountUsd: String, val qty: String, val fee: String, val price: String, val reference: String, val bpsVsReference: Double = 0.0,
    val listing: PreviewListingDto, val badge: String, val issues: List<String> = emptyList(), val expiresAt: String, val approve: JsonObject? = null,
)
@Serializable data class ReceiptListingDto(val symbol: String, val chain: String, val price: String, val stale: Boolean = false)
@Serializable data class ReceiptDto(
    val publicId: String, val mode: String, val side: String, val ticker: String, val name: String, val estimated: Boolean = false,
    val qty: String, val amountUsd: String, val fee: String, val fill: String, val reference: String, val slippageBps: Double = 0.0,
    val listing: PreviewListingDto, val route: String = "", val listings: List<ReceiptListingDto> = emptyList(),
    val referenceFrom: String = "quote", val quotedAt: String? = null, val savedVsWorst: String = "0", val at: String, val txUrl: String? = null,
)
@Serializable data class PlacedDto(val orderId: String, val payloads: List<String> = emptyList())
@Serializable data class OrderDto(val orderId: String, val status: String, val receipt: ReceiptDto? = null, val failureReason: String? = null)

@Serializable data class AllocationDto(val ticker: String, val percent: Int, val rationale: String = "")
@Serializable data class PlanOrderDto(val ticker: String, val amountUsd: String, val badge: String)
@Serializable data class PlanDto(
    val id: String, val goal: String, val summary: String, val horizon: String = "", val riskLevel: String = "",
    val allocations: List<AllocationDto> = emptyList(), val orders: List<PlanOrderDto> = emptyList(), val risks: List<String> = emptyList(),
    val disclaimer: String = "", val expiresAt: String,
)
@Serializable data class PlanSummaryDto(val id: String, val goal: String, val summary: String)

fun mode(s: String?) = if (s == "live") Mode.LIVE else Mode.DEMO
fun side(s: String) = if (s == "sell") Side.SELL else Side.BUY
fun badge(s: String) = when (s) { "real" -> Badge.REAL; "differ" -> Badge.DIFFER; "closed" -> Badge.CLOSED; else -> Badge.CHECK }
/** Accepts the chain id ("solana") or its display name ("Robinhood chain"). */
fun chain(s: String) = Chain.entries.firstOrNull { it.name.equals(s, true) || it.label.equals(s, true) } ?: Chain.OTHER

fun CheckDto.toDomain(): PriceCheck {
    val fair = listings.filterNot { it.outlier }
    val chosenPrice = listings.firstOrNull { it.assetId == chosen }?.price?.let(::BigDecimal)
    val rows = listings.map { l ->
        val p = BigDecimal(l.price)
        val why = when {
            l.assetId == chosen -> Why.CLOSEST
            l.outlier -> Why.OUTLIER
            chosenPrice != null && p > chosenPrice -> Why.PRICIER
            else -> Why.CHEAPER
        }
        ListingCheck(Listing(l.symbol, chain(l.chain), p), l.deviationBps / 100, l.assetId == chosen, why)
    }
    val prices = fair.map { BigDecimal(it.price) }
    val spread = if (prices.size < 2) 0.0 else (prices.max() - prices.min()).divide(prices.min(), MathContext.DECIMAL64).toDouble() * 100
    return PriceCheck(badge(badge), BigDecimal(consensus), spread, rows)
}

fun SnapshotDto.toDomain(): Stock {
    val c = check.toDomain()
    val tags = tags.mapNotNull { t -> Tag.entries.firstOrNull { it.name.equals(t, true) } }.toSet()
    return Stock(ticker, name, tags, c.rows.map { it.listing }, changePct, c, check.reason)
}

fun PreviewDto.toDomain(asked: BigDecimal, planId: String?) = Quote(
    id = previewId, ticker = ticker, name = name, side = side(side), usd = BigDecimal(amountUsd), shares = BigDecimal(qty),
    fillPrice = BigDecimal(price), reference = BigDecimal(reference), bps = bpsVsReference, fee = BigDecimal(fee), mode = mode(mode),
    listing = Listing(listing.symbol, chain(listing.chain), BigDecimal(price)), reason = listing.reason, badge = badge(badge),
    estimated = estimated, issues = issues, expiresAt = Instant.parse(expiresAt), approve = approve, asked = asked, planId = planId,
)

fun ReceiptDto.toDomain() = Receipt(
    id = publicId, ticker = ticker, name = name, side = side(side), usd = BigDecimal(amountUsd), shares = BigDecimal(qty),
    fillPrice = BigDecimal(fill), reference = BigDecimal(reference), referenceFrom = referenceFrom, quotedAt = quotedAt?.let(Instant::parse),
    slippageBps = slippageBps, fee = BigDecimal(fee), listing = Listing(listing.symbol, chain(listing.chain), BigDecimal(fill)), route = route,
    snapshot = listings.map { ReceiptListing(it.symbol, it.chain, BigDecimal(it.price), it.stale) }, savedUsd = BigDecimal(savedVsWorst),
    time = Instant.parse(at), txUrl = txUrl, mode = mode(mode), estimated = estimated,
)

fun PortfolioDto.toDomain() = Portfolio(
    mode(mode), BigDecimal(cash), BigDecimal(total), BigDecimal(invested), BigDecimal(unrealized), BigDecimal(realized), BigDecimal(today),
    holdings.map { Holding(it.ticker, it.name, BigDecimal(it.qty), it.cost?.let(::BigDecimal), BigDecimal(it.value), it.changePct) },
)

fun ActivityItemDto.toDomain() = Activity(
    id = id, kind = when (kind) { "sell" -> ActivityKind.SELL; "deposit" -> ActivityKind.DEPOSIT; else -> ActivityKind.BUY },
    title = ticker ?: chain?.let { chain(it).label } ?: "", usd = amountUsd?.let(::BigDecimal), time = Instant.parse(at), status = status,
    receiptId = publicId, mode = if (kind == "deposit") Mode.LIVE else mode(mode),
)

fun PlanDto.toDomain() = Plan(
    id = id, goal = goal, summary = summary, horizon = horizon, risk = riskLevel,
    allocations = allocations.map { Allocation(it.ticker, it.percent, it.rationale) }, risks = risks,
    orders = orders.map { PlanOrder(it.ticker, BigDecimal(it.amountUsd), badge(it.badge)) }, expiresAt = Instant.parse(expiresAt), disclaimer = disclaimer,
)
