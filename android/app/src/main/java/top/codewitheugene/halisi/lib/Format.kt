// Money, percent and time formatting. Money stays BigDecimal end to end (no float maths on amounts).
package top.codewitheugene.halisi.lib

import java.math.BigDecimal
import java.math.RoundingMode
import java.text.DecimalFormat
import java.text.DecimalFormatSymbols
import java.time.Duration
import java.time.Instant
import java.time.format.DateTimeFormatter
import java.util.Locale

object Format {
    private val sym = DecimalFormatSymbols(Locale.US)
    private fun df(p: String) = DecimalFormat(p, sym).apply { roundingMode = RoundingMode.HALF_EVEN }

    // shortcut: fixed indicative rate for the KSh hint; read a live FX quote when funding goes live.
    val KES_PER_USD = BigDecimal("129.20")

    fun usd(v: BigDecimal): String = (if (v.signum() < 0) "−$" else "$") + df("#,##0.00").format(v.abs())
    fun signedUsd(v: BigDecimal): String = (if (v.signum() < 0) "−" else "+") + usd(v.abs())
    fun usdc(v: BigDecimal): String = df("#,##0.00").format(v) + " USDC"
    fun ksh(usd: BigDecimal): String = "KSh " + df("#,##0").format(usd.multiply(KES_PER_USD))
    fun price(v: BigDecimal): String = usd(v)
    fun shares(v: BigDecimal): String = df("0.0000").format(v)
    fun pct(v: Double): String = (if (v < 0) "−" else "+") + df("0.00").format(kotlin.math.abs(v)) + "%"
    fun pctPlain(v: Double): String = df("0.0#").format(kotlin.math.abs(v)) + "%"
    fun bps(v: Double): String = (if (v < 0) "−" else "+") + df("0").format(kotlin.math.abs(v)) + " bps"

    private val eat = DateTimeFormatter.ofPattern("d MMM yyyy, HH:mm 'EAT'", Locale.US).withZone(MarketHours.NAIROBI)
    private val hm = DateTimeFormatter.ofPattern("HH:mm", Locale.US).withZone(MarketHours.NAIROBI)
    fun timeEat(t: Instant): String = eat.format(t)
    fun clockEat(t: Instant): String = hm.format(t)
    fun hoursMinutes(d: Duration): String = if (d.toHours() > 0) "${d.toHours()} h ${d.toMinutesPart()} m" else "${d.toMinutes()} m"
    fun mmss(seconds: Long): String = "%d:%02d".format(seconds / 60, seconds % 60)

    /** Parses what the user typed on the keypad; null when it isn't a number. */
    fun parseAmount(s: String): BigDecimal? = s.takeIf { it.isNotBlank() }?.toBigDecimalOrNull()?.setScale(2, RoundingMode.DOWN)
}
