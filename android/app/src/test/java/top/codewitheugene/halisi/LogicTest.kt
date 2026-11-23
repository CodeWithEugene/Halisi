package top.codewitheugene.halisi

import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test
import top.codewitheugene.halisi.data.ActivityKind
import top.codewitheugene.halisi.data.ApiException
import top.codewitheugene.halisi.data.FakeHalisiData
import top.codewitheugene.halisi.data.Passkeys
import top.codewitheugene.halisi.data.parseError
import top.codewitheugene.halisi.lib.Badge
import top.codewitheugene.halisi.lib.Chain
import top.codewitheugene.halisi.lib.Format
import top.codewitheugene.halisi.lib.Listing
import top.codewitheugene.halisi.lib.MarketHours
import top.codewitheugene.halisi.lib.RealPrice
import top.codewitheugene.halisi.lib.Side
import top.codewitheugene.halisi.lib.Why
import top.codewitheugene.halisi.ui.screens.amountError
import top.codewitheugene.halisi.ui.screens.pressKey
import java.math.BigDecimal
import java.time.Clock
import java.time.Instant
import java.time.ZoneOffset

class RealPriceTest {
    private fun l(sym: String, p: String, c: Chain = Chain.SOLANA) = Listing(sym, c, BigDecimal(p))

    @Test fun `listings within half a percent are a real price and the cheapest wins`() {
        val c = RealPrice.check(listOf(l("A", "100.00", Chain.BASE), l("B", "100.20"), l("C", "100.40", Chain.ROBINHOOD)), marketOpen = true)
        assertEquals(Badge.REAL, c.badge)
        assertEquals("A", c.chosen.listing.symbol)
        assertEquals(Why.CHEAPEST_FAIR, c.chosen.why)
        assertEquals(BigDecimal("100.20"), c.realPrice)
    }

    @Test fun `an outlier is never chosen, even when it is cheapest`() {
        // NVDAon traded 61% away from the others on 18 Nov (docs/evidence).
        val c = RealPrice.check(listOf(l("NVDA", "151.80"), l("NVDAC", "151.32"), l("NVDAon", "90.00"), l("NVDAX", "152.52")), marketOpen = true)
        assertEquals(Badge.DIFFER, c.badge)
        assertEquals("NVDAC", c.chosen.listing.symbol)
        assertEquals(Why.OUTLIER, c.rows.first { it.listing.symbol == "NVDAon" }.why)
    }

    @Test fun `selling picks the highest fair price`() {
        val c = RealPrice.check(listOf(l("A", "100.00"), l("B", "100.30")), marketOpen = true, side = Side.SELL)
        assertEquals("B", c.chosen.listing.symbol)
    }

    @Test fun `closed market shows the pause badge unless prices differ`() {
        assertEquals(Badge.CLOSED, RealPrice.check(listOf(l("A", "100.00"), l("B", "100.10")), marketOpen = false).badge)
        assertEquals(Badge.DIFFER, RealPrice.check(listOf(l("A", "100.00"), l("B", "110.00")), marketOpen = false).badge)
        assertEquals(Badge.CHECK, RealPrice.check(listOf(l("A", "100.00"), l("B", "101.00")), marketOpen = true).badge)
    }
}

class MarketHoursTest {
    private fun at(iso: String) = MarketHours.status(Instant.parse(iso))

    @Test fun `before the open on a winter Monday it opens at 17 30 EAT`() {
        val s = at("2026-11-23T14:00:00Z") // Mon 09:00 New York (EST)
        assertFalse(s.open)
        assertEquals("17:30", Format.clockEat(s.next))
        assertEquals("30 m", Format.hoursMinutes(s.until))
    }

    @Test fun `in summer time it opens at 16 30 EAT`() {
        assertEquals("16:30", Format.clockEat(at("2026-07-06T12:00:00Z").next)) // Mon 08:00 EDT
    }

    @Test fun `open during the session and closes at midnight EAT in winter`() {
        val s = at("2026-11-23T16:00:00Z")
        assertTrue(s.open)
        assertEquals("00:00", Format.clockEat(s.next))
    }

    @Test fun `weekend rolls to Monday`() {
        val s = at("2026-11-21T18:00:00Z") // Saturday
        assertFalse(s.open)
        assertEquals(Instant.parse("2026-11-23T14:30:00Z"), s.next)
    }
}

class InputTest {
    @Test fun keypad() {
        assertEquals("5", pressKey("0", "5"))
        assertEquals("0.", pressKey("", "."))
        assertEquals("1.2", pressKey("1.2", "."))
        assertEquals("1.25", pressKey("1.2", "5"))
        assertEquals("1.25", pressKey("1.25", "9")) // two decimals max
        assertEquals("1.", pressKey("1.2", "⌫"))
    }

    @Test fun amounts() {
        val bal = BigDecimal("20.00")
        assertNull(amountError(BigDecimal("10.00"), bal))
        assertEquals(R.string.err_below_min, amountError(BigDecimal("0.50"), bal))
        assertEquals(R.string.err_above_cap, amountError(BigDecimal("26.00"), BigDecimal("1000")))
        assertEquals(R.string.err_above_balance, amountError(BigDecimal("21.00"), bal))
        assertEquals("−$1,234.50", Format.usd(BigDecimal("-1234.5")))
        assertEquals("+0.40%", Format.pct(0.4))
    }

    @Test fun errors() {
        val e = parseError(409, """{"error":{"code":"quote_stale","message":"The price moved.","requestId":"r-1"}}""", null)
        assertEquals("quote_stale", e.code); assertEquals("r-1", e.requestId)
        assertEquals("server", parseError(502, "<html>", "h-2").code)
        assertEquals("h-2", parseError(502, "<html>", "h-2").requestId)
        assertEquals("server", parseError(404, "<!DOCTYPE html>", null).code) // /api not deployed yet
        assertEquals("cancelled", Passkeys.domError(androidx.credentials.exceptions.domerrors.NotAllowedError(), null).code)
        assertEquals("exists", Passkeys.domError(androidx.credentials.exceptions.domerrors.InvalidStateError(), null).code)
        assertEquals("app_not_linked", Passkeys.domError(androidx.credentials.exceptions.domerrors.SecurityError(), null).code)
    }
}

class FakeDataTest {
    private val clock = Clock.fixed(Instant.parse("2026-11-23T16:00:00Z"), ZoneOffset.UTC)

    @Test fun `a demo buy spends demo money and writes a receipt`() = runTest {
        val d = FakeHalisiData(clock, latencyMs = 0, seed = false)
        val q = d.quote("AAPL", Side.BUY, BigDecimal("10.00"))
        val r = d.execute(q)
        assertEquals(BigDecimal("990.00"), d.account.value.demoCash)
        assertEquals(r, d.receipt(r.id))
        assertEquals(1, d.account.value.holdings.size)
        val sell = d.execute(d.quote("AAPL", Side.SELL, BigDecimal("5.00")))
        assertEquals(BigDecimal("995.00"), d.account.value.demoCash)
        assertTrue(sell.shares < r.shares)
    }

    @Test fun `seeded demo history agrees with the balance`() = runTest {
        val a = FakeHalisiData(clock, latencyMs = 0).account.value
        val signed = a.activity.fold(BigDecimal.ZERO) { sum, x -> when (x.kind) {
            ActivityKind.DEPOSIT, ActivityKind.FAMILY, ActivityKind.SELL -> sum + x.usd
            ActivityKind.WITHDRAWAL, ActivityKind.BUY -> sum - x.usd
            ActivityKind.PLAN -> sum } }
        assertEquals(a.demoCash, signed)
        assertEquals(ActivityKind.entries.toSet(), a.activity.map { it.kind }.toSet())
        assertTrue(a.activity.filter { it.kind == ActivityKind.BUY || it.kind == ActivityKind.SELL }.all { it.receiptId in a.receipts })
        assertEquals(setOf("SPY", "AAPL", "QQQ", "NVDA", "TSLA", "COIN", "AMZN"), a.holdings.map { it.ticker }.toSet())
    }

    @Test fun `stale quotes and short balances are refused`() = runTest {
        val d = FakeHalisiData(clock, latencyMs = 0, seed = false)
        val q = d.quote("SPY", Side.BUY, BigDecimal("10.00"))
        val late = FakeHalisiData(Clock.offset(clock, java.time.Duration.ofMinutes(5)), latencyMs = 0, seed = false)
        try { late.execute(q); fail() } catch (e: ApiException) { assertEquals("quote_stale", e.code) }
        val sell = d.quote("SPY", Side.SELL, BigDecimal("5.00"))
        assertEquals(listOf("insufficient_shares"), sell.issues)
    }

    @Test fun `Mshauri never suggests a stock whose prices differ`() = runTest {
        val d = FakeHalisiData(clock, latencyMs = 0, seed = false)
        val stocks = d.stocks().associateBy { it.ticker }
        assertEquals(Badge.DIFFER, stocks.getValue("SNDK").check.badge) // 4% average gap that week
        val p = d.plan("Nataka kuanza na \$10")
        assertTrue(p.orders.none { it.badge == Badge.DIFFER })
        assertTrue(p.orders.all { it.usd <= BigDecimal("25.00") })
        assertTrue(p.summary.startsWith("Anza"))
    }
}
