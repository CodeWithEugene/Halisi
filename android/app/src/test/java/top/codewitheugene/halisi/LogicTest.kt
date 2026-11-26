package top.codewitheugene.halisi

import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import top.codewitheugene.halisi.data.CheckDto
import top.codewitheugene.halisi.data.Mode
import top.codewitheugene.halisi.data.ReceiptDto
import top.codewitheugene.halisi.data.Stamp
import top.codewitheugene.halisi.data.json
import top.codewitheugene.halisi.data.toDomain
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
        assertNull(amountError(BigDecimal("10.00"), bal, BigDecimal("25")))
        assertEquals(R.string.err_below_min, amountError(BigDecimal("0.50"), bal, BigDecimal("25")))
        assertEquals(R.string.err_above_cap, amountError(BigDecimal("26.00"), BigDecimal("1000"), BigDecimal("25")))
        assertNull(amountError(BigDecimal("60.00"), BigDecimal("1000"), BigDecimal("100")))
        assertEquals(R.string.err_above_balance, amountError(BigDecimal("21.00"), bal, BigDecimal("25")))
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

class StampTest {
    @Test fun `challenge is the base64url of the payload's hex digest string, not the raw digest`() {
        // sha256("abc") = ba7816bf...15ad, and the challenge encodes those 64 ASCII hex characters.
        val hex = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        assertEquals(java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(hex.toByteArray()), Stamp.challenge("abc"))
        val opts = json.parseToJsonElement(Stamp.options("abc", "halisi.codewitheugene.top", "cred-1")).jsonObject
        assertEquals("required", opts["userVerification"]!!.jsonPrimitive.content)
        assertEquals("cred-1", opts["allowCredentials"]!!.jsonArray[0].jsonObject["id"]!!.jsonPrimitive.content)
    }

    @Test fun `stamp is compact JSON with Turnkey's key order and unpadded base64url values`() {
        val assertion = """{"id":"Y3JlZA","rawId":"Y3JlZA","type":"public-key","response":{"clientDataJSON":"Y2Q=","signature":"c2ln+/","authenticatorData":"YWQ","userHandle":"dQ"}}"""
        assertEquals("""{"authenticatorData":"YWQ","clientDataJson":"Y2Q","credentialId":"Y3JlZA","signature":"c2ln-_"}""", Stamp.header(assertion))
    }
}

class MappingTest {
    @Test fun `a receipt with a stale listing maps to domain types with exact decimals`() {
        val body = """{"publicId":"AbCdEf1234","mode":"live","side":"buy","ticker":"AAPL","name":"Apple","estimated":false,"qty":"0.02840000",
            "amountUsd":"9.98","fee":"0.02","fill":"351.4085","reference":"351.2000","slippageBps":5.9,
            "listing":{"symbol":"AAPLX","chain":"solana","chainName":"Solana"},"route":"Best price after fees.",
            "listings":[{"symbol":"AAPLX","chain":"Solana","price":"351.2","priceAt":"2026-11-26T13:00:00Z","stale":false},
                        {"symbol":"AAPLC","chain":"Base","price":"360.1","priceAt":"2026-11-26T08:00:00Z","stale":true}],
            "referenceFrom":"quote","quotedAt":"2026-11-26T13:05:00.000Z","savedVsWorst":"0.00","at":"2026-11-26T13:06:00.000Z","txUrl":"https://solscan.io/tx/abc","extra":1}"""
        val r = json.decodeFromString<ReceiptDto>(body).toDomain()
        assertEquals(Mode.LIVE, r.mode)
        assertEquals(BigDecimal("351.4085"), r.fillPrice)
        assertEquals(Chain.SOLANA, r.listing.chain)
        assertEquals(listOf(false, true), r.snapshot.map { it.stale })
        assertEquals("Base", r.snapshot[1].chain)
        assertEquals(Instant.parse("2026-11-26T13:05:00Z"), r.quotedAt)
        assertEquals("https://halisi.codewitheugene.top/app/r/AbCdEf1234", r.shareUrl)
    }

    @Test fun `the server's price check keeps its chosen listing and badge`() {
        val c = json.decodeFromString<CheckDto>("""{"consensus":"723.5412","badge":"closed","maxDeviationBps":5.9,"listings":[
            {"assetId":"a","symbol":"SPY","chain":"robinhood","price":"723.11","deviationBps":-5.9,"outlier":false},
            {"assetId":"b","symbol":"SPYX","chain":"solana","price":"723.96","deviationBps":5.9,"outlier":false}],"chosen":"b","reason":"r"}""").toDomain()
        assertEquals(Badge.CLOSED, c.badge)
        assertEquals("SPYX", c.chosen.listing.symbol)
        assertEquals(Why.CHEAPER, c.rows[0].why)
        assertEquals(0.059, c.rows[1].deviationPct, 1e-9)
    }
}
