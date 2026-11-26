// The Real-Price Check: compare one stock's listings across chains and pick the fair one.
package top.codewitheugene.halisi.lib

import java.math.BigDecimal
import java.math.MathContext
import java.math.RoundingMode

enum class Chain(val label: String) { ROBINHOOD("Robinhood chain"), BASE("Base"), SOLANA("Solana"), OTHER("Other chain") }

data class Listing(val symbol: String, val chain: Chain, val price: BigDecimal)

/** 🟢 Real price · 🟡 Check price · 🔴 Prices differ · ⏸ Market closed. */
enum class Badge { REAL, CHECK, DIFFER, CLOSED }

enum class Side { BUY, SELL }

enum class Why { CHEAPEST_FAIR, HIGHEST_FAIR, CLOSEST, OUTLIER, PRICIER, CHEAPER }

data class ListingCheck(val listing: Listing, val deviationPct: Double, val chosen: Boolean, val why: Why)

data class PriceCheck(
    val badge: Badge,
    val realPrice: BigDecimal,
    /** Gap between the cheapest and the priciest listing, in percent. */
    val spreadPct: Double,
    val rows: List<ListingCheck>,
) {
    val chosen: ListingCheck get() = rows.first { it.chosen }
    val priciest: BigDecimal get() = rows.maxOf { it.listing.price }
}

object RealPrice {
    const val REAL_MAX_PCT = 0.5
    const val CHECK_MAX_PCT = 2.0
    /** A listing within this distance of the real price counts as fair. */
    const val FAIR_PCT = 1.0

    private val mc = MathContext(12, RoundingMode.HALF_EVEN)

    fun median(prices: List<BigDecimal>): BigDecimal {
        val s = prices.sorted()
        return if (s.size % 2 == 1) s[s.size / 2] else (s[s.size / 2 - 1] + s[s.size / 2]).divide(BigDecimal(2), mc)
    }

    fun check(listings: List<Listing>, marketOpen: Boolean, side: Side = Side.BUY): PriceCheck {
        require(listings.isNotEmpty()) { "a stock needs at least one listing" }
        val real = median(listings.map { it.price })
        val dev = listings.associateWith { it.price.subtract(real).divide(real, mc).toDouble() * 100 }
        val min = listings.minOf { it.price }
        val spread = listings.maxOf { it.price }.subtract(min).divide(min, mc).toDouble() * 100
        val fair = listings.filter { kotlin.math.abs(dev.getValue(it)) <= FAIR_PCT }
        val chosen = when {
            fair.isEmpty() -> listings.minBy { kotlin.math.abs(dev.getValue(it)) }
            side == Side.BUY -> fair.minBy { it.price }
            else -> fair.maxBy { it.price }
        }
        val chosenWhy = when {
            fair.isEmpty() -> Why.CLOSEST
            side == Side.BUY -> Why.CHEAPEST_FAIR
            else -> Why.HIGHEST_FAIR
        }
        val rows = listings.map { l ->
            val why = when {
                l == chosen -> chosenWhy
                kotlin.math.abs(dev.getValue(l)) > FAIR_PCT -> Why.OUTLIER
                l.price > chosen.price -> Why.PRICIER
                else -> Why.CHEAPER
            }
            ListingCheck(l, dev.getValue(l), l == chosen, why)
        }
        val badge = when {
            spread > CHECK_MAX_PCT -> Badge.DIFFER
            !marketOpen -> Badge.CLOSED
            spread > REAL_MAX_PCT -> Badge.CHECK
            else -> Badge.REAL
        }
        return PriceCheck(badge, real, spread, rows)
    }
}
