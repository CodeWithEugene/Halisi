// U.S. market hours shown in Nairobi time. java.time handles New York DST, so nothing is hard-coded in EAT.
package top.codewitheugene.halisi.lib

import java.time.DayOfWeek
import java.time.Duration
import java.time.Instant
import java.time.LocalTime
import java.time.ZoneId
import java.time.ZonedDateTime

object MarketHours {
    val NEW_YORK: ZoneId = ZoneId.of("America/New_York")
    val NAIROBI: ZoneId = ZoneId.of("Africa/Nairobi")
    private val OPEN = LocalTime.of(9, 30)
    private val CLOSE = LocalTime.of(16, 0)

    /** [open] now, and when it next opens or closes. */
    data class Status(val open: Boolean, val next: Instant, val until: Duration) {
        val nextEat: ZonedDateTime get() = next.atZone(NAIROBI)
    }

    // shortcut: weekdays only, ignores NYSE holidays and half days; read the exchange calendar once trading is live.
    private fun tradingDay(d: ZonedDateTime) = d.dayOfWeek != DayOfWeek.SATURDAY && d.dayOfWeek != DayOfWeek.SUNDAY

    fun status(now: Instant): Status {
        val ny = now.atZone(NEW_YORK)
        val openToday = ny.with(OPEN)
        val closeToday = ny.with(CLOSE)
        if (tradingDay(ny) && !ny.isBefore(openToday) && ny.isBefore(closeToday))
            return Status(true, closeToday.toInstant(), Duration.between(now, closeToday.toInstant()))
        var day = if (tradingDay(ny) && ny.isBefore(openToday)) ny else ny.plusDays(1)
        while (!tradingDay(day)) day = day.plusDays(1)
        val next = day.with(OPEN).toInstant()
        return Status(false, next, Duration.between(now, next))
    }
}
