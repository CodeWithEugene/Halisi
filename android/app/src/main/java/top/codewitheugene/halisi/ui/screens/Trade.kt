// S11 Amount, S12 Preview, S13 Approve (OS prompt), S14 Progress, S16 Trade problems. S17 Sell reuses the same screens.
package top.codewitheugene.halisi.ui.screens

import androidx.activity.compose.LocalActivity
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Backspace
import androidx.compose.material.icons.filled.Fingerprint
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import top.codewitheugene.halisi.LocalApp
import top.codewitheugene.halisi.R
import top.codewitheugene.halisi.data.ApiException
import top.codewitheugene.halisi.data.Mode
import top.codewitheugene.halisi.data.Quote
import top.codewitheugene.halisi.lib.Format
import top.codewitheugene.halisi.lib.Side
import top.codewitheugene.halisi.ui.components.*
import top.codewitheugene.halisi.ui.reset
import top.codewitheugene.halisi.ui.theme.*
import java.math.BigDecimal
import java.math.RoundingMode
import java.time.Duration
import java.time.Instant

private val MIN = BigDecimal("1.00")
/** Per-trade caps the server enforces (services/trading.ts DEMO_CAP_USD, env TRADE_CAP_USD). */
fun capFor(mode: Mode): BigDecimal = if (mode == Mode.DEMO) BigDecimal("100") else BigDecimal("25")

/** Validates a trade amount; returns the string resource of the inline error, or null when it's fine. */
fun amountError(usd: BigDecimal?, available: BigDecimal, cap: BigDecimal): Int? = when {
    usd == null || usd.signum() == 0 -> null
    usd < MIN -> R.string.err_below_min
    usd > cap -> R.string.err_above_cap
    usd > available -> R.string.err_above_balance
    else -> null
}

@Composable
fun TradeAmount(nav: NavHostController, sideArg: String, ticker: String, prefill: String?, planId: String? = null) {
    val app = LocalApp.current
    val side = if (sideArg == "sell") Side.SELL else Side.BUY
    val account by app.data.account.collectAsState()
    val (load, retry) = rememberLoad(ticker) { app.data.refresh(); app.data.stock(ticker) }
    val stock = (load as? Load.Ok)?.value
    var typed by rememberSaveable { mutableStateOf(prefill ?: "") }
    var ksh by rememberSaveable { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var serverError by remember { mutableStateOf<ApiException?>(null) }
    val scope = rememberCoroutineScope()
    val holdingValue = account.holdings.firstOrNull { it.ticker == ticker }?.value?.setScale(2, RoundingMode.DOWN)
    val available = if (side == Side.BUY) account.cash else holdingValue ?: BigDecimal.ZERO
    val cap = capFor(account.mode)
    val entered = Format.parseAmount(typed)
    val usd = if (ksh) entered?.divide(Format.KES_PER_USD, 2, RoundingMode.DOWN) else entered
    val err = amountError(usd, available, cap)

    FlowScreen(stringResource(if (side == Side.BUY) R.string.buy_x else R.string.sell_x, stock?.name ?: ticker), { nav.popBackStack() }, mode = account.mode, close = true, bottom = {
        PrimaryButton(stringResource(R.string.continue_), {
            busy = true; serverError = null
            scope.launch {
                try { app.quote.value = app.data.quote(ticker, side, usd!!, planId); app.lastError.value = null; nav.navigate("preview") }
                catch (e: ApiException) { serverError = e } finally { busy = false }
            }
        }, enabled = usd != null && usd.signum() > 0 && err == null && !busy)
    }) {
        if (load is Load.Err) { item { ErrorState(load.error, retry) }; return@FlowScreen }
        if (app.session.value?.demo == true) item { Banner(BannerKind.INFO, stringResource(R.string.wallet_needed)); Spacer(Modifier.height(12.dp)) }
        item {
            Text(stringResource(if (side == Side.BUY) R.string.available_cash else R.string.available_holding, Format.usd(available)) +
                (if (account.mode == Mode.DEMO) " · " + stringResource(R.string.mode_demo) else ""),
                style = MaterialTheme.typography.bodyMedium, color = tokens.textMuted)
            Spacer(Modifier.height(16.dp))
            val shown = (if (ksh) "KSh " else "$") + typed.ifEmpty { "0" }
            val spoken = usd?.let { stringResource(R.string.a11y_dollars, it.toPlainString()) } ?: ""
            Text(shown, style = MaterialTheme.typography.displayLarge, color = tokens.text, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth().semantics { contentDescription = spoken })
            Text(if (ksh) "≈ " + (usd?.let(Format::usd) ?: "$0.00") else "≈ " + Format.ksh(usd ?: BigDecimal.ZERO), style = MaterialTheme.typography.bodyMedium,
                color = tokens.textMuted, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
            Text(stringResource(R.string.cap_note, Format.usd(cap)), style = MaterialTheme.typography.bodySmall, color = tokens.textMuted, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
            (err ?: serverError?.let { 0 })?.let {
                Spacer(Modifier.height(8.dp))
                if (it == 0) serverError?.let { e -> Banner(BannerKind.ERROR, errorMessage(e) + (e.requestId?.let { id -> "\n" + stringResource(R.string.error_code, id) } ?: "")) }
                else Banner(BannerKind.ERROR, if (it == R.string.err_above_cap) stringResource(it, Format.usd(cap)) else stringResource(it), if (it == R.string.err_above_balance && side == Side.BUY) stringResource(R.string.add_money) else null) { nav.navigate("fund") }
            }
            Spacer(Modifier.height(16.dp))
            Segmented(listOf(false to "$ USD", true to "KSh"), ksh) { ksh = it; typed = "" }
            Spacer(Modifier.height(12.dp))
            val chips = if (side == Side.BUY) listOf("1", "5", "10", "25") else listOf("1", "5", "10")
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                chips.forEach { c -> SecondaryButton("$$c", { ksh = false; typed = c }, Modifier.weight(1f)) }
                if (side == Side.SELL) SecondaryButton(stringResource(R.string.sell_all), { ksh = false; typed = available.min(cap).toPlainString() }, Modifier.weight(1.4f))
            }
            Spacer(Modifier.height(12.dp))
            Keypad { typed = pressKey(typed, it) }
        }
    }
}

/** Keypad input: at most 2 decimals and 9 characters, no leading zeros. */
fun pressKey(typed: String, k: String): String = when {
    k == "⌫" -> typed.dropLast(1)
    k == "." -> if ('.' in typed) typed else typed.ifEmpty { "0" } + "."
    typed.length >= 9 || ('.' in typed && typed.substringAfter('.').length >= 2) -> typed
    typed == "0" -> k
    else -> typed + k
}

@Composable
private fun Keypad(onKey: (String) -> Unit) {
    val back = stringResource(R.string.a11y_delete)
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        listOf(listOf("1", "2", "3"), listOf("4", "5", "6"), listOf("7", "8", "9"), listOf(".", "0", "⌫")).forEach { row ->
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                row.forEach { k ->
                    TextButton({ onKey(k) }, Modifier.weight(1f).height(56.dp).clip(RoundedCornerShape(12.dp)).background(tokens.surface)) {
                        if (k == "⌫") Icon(Icons.AutoMirrored.Filled.Backspace, back, tint = tokens.text)
                        else Text(k, style = MaterialTheme.typography.headlineMedium, color = tokens.text)
                    }
                }
            }
        }
    }
}

@Composable
private fun Line(label: String, value: String, mono: Boolean = false) {
    Row(Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
        Text(label, style = MaterialTheme.typography.bodyMedium, color = tokens.textMuted, modifier = Modifier.weight(1f))
        Text(value, style = MaterialTheme.typography.bodyMedium.copy(fontFeatureSettings = TNUM, fontFamily = if (mono) Mono else Manrope), color = tokens.text, textAlign = TextAlign.End, modifier = Modifier.weight(1.3f))
    }
}

@Composable
fun TradePreview(nav: NavHostController) {
    val app = LocalApp.current
    val q by app.quote.collectAsState()
    val lastError by app.lastError.collectAsState()
    val quote = q ?: run { LaunchedEffect(Unit) { nav.popBackStack() }; return }
    var ack by rememberSaveable { mutableStateOf(false) }
    var left by remember(quote.id) { mutableLongStateOf(Duration.between(Instant.now(), quote.expiresAt).seconds) }
    LaunchedEffect(quote.id) {
        while (true) {
            left = Duration.between(Instant.now(), quote.expiresAt).seconds.coerceAtLeast(0)
            if (left == 0L) { // auto-refresh on expiry
                runCatching { app.quote.value = app.data.quote(quote.ticker, quote.side, quote.asked, quote.planId) }; break
            }
            delay(1000)
        }
    }

    FlowScreen(stringResource(R.string.preview_title), { nav.popBackStack() }, mode = quote.mode, bottom = {
        Text(stringResource(R.string.price_held, Format.mmss(left)), style = MaterialTheme.typography.bodyMedium, color = tokens.textMuted, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
        // The passkey prompt itself is the approval; it opens on the progress screen.
        PrimaryButton(stringResource(if (quote.side == Side.BUY) R.string.buy_with_fingerprint else R.string.sell_with_fingerprint), {
            app.lastError.value = null; nav.navigate("progress") { popUpTo("preview") { inclusive = true } }
        }, enabled = (!quote.needsAck || ack) && left > 0, icon = Icons.Filled.Fingerprint)
    }) {
        item {
            Surface20 {
                Text(stringResource(R.string.you_get, Format.shares(quote.shares), quote.name), style = MaterialTheme.typography.headlineMedium, color = tokens.text)
                Text(stringResource(R.string.for_amount, Format.usd(quote.usd)), style = MaterialTheme.typography.bodyLarge, color = tokens.textMuted)
                Divider()
                Line(stringResource(R.string.price), Format.price(quote.fillPrice))
                Line(stringResource(R.string.vs_real_price), Format.bps(quote.bps) + " (" + Format.price(quote.reference) + ")")
                Line(stringResource(R.string.fee), Format.usd(quote.fee))
                Line(stringResource(R.string.listing), "${quote.listing.chain.label} · ${quote.listing.symbol}")
                Text(quote.reason, style = MaterialTheme.typography.bodySmall, color = tokens.textMuted)
                Line(stringResource(R.string.mode), stringResource(if (quote.mode == Mode.DEMO) R.string.mode_demo else R.string.mode_live))
                Row(verticalAlignment = Alignment.CenterVertically) { Text(stringResource(R.string.real_price_check), style = MaterialTheme.typography.bodyMedium, color = tokens.textMuted, modifier = Modifier.weight(1f)); RealPriceBadge(quote.badge) }
            }
        }
        if (quote.estimated) item { Spacer(Modifier.height(8.dp)); Banner(BannerKind.INFO, stringResource(R.string.estimate_note)) }
        quote.issues.forEach { i -> item { Spacer(Modifier.height(8.dp)); Banner(BannerKind.ERROR, i) } }
        when (lastError?.code) {
            null -> {}
            "cancelled" -> item { Spacer(Modifier.height(8.dp)); Banner(BannerKind.INFO, stringResource(R.string.signing_cancelled)) }
            else -> item { Spacer(Modifier.height(8.dp)); Banner(BannerKind.ERROR, lastError!!.message) }
        }
        if (quote.mode == Mode.DEMO) item { Spacer(Modifier.height(8.dp)); Banner(BannerKind.WARN, stringResource(R.string.demo_caption)) }
        if (quote.needsAck) item {
            Row(Modifier.fillMaxWidth().padding(top = 12.dp).toggleable(ack, role = Role.Checkbox) { ack = it }.heightIn(min = 48.dp), verticalAlignment = Alignment.CenterVertically) {
                Checkbox(ack, null); Spacer(Modifier.width(8.dp)); Text(stringResource(R.string.ack_price_may_differ), color = tokens.text, style = MaterialTheme.typography.bodyLarge)
            }
        }
    }
}

@Composable
fun TradeProgress(nav: NavHostController) {
    val app = LocalApp.current
    val activity = LocalActivity.current!!
    val quote = app.quote.collectAsState().value ?: return
    var done by remember { mutableIntStateOf(1) }
    LaunchedEffect(quote.id) {
        try {
            val r = app.data.execute(activity, quote) { done = it }
            done = 4; delay(400)
            nav.navigate("receipt/${r.id}") { popUpTo("home") }
        } catch (e: ApiException) {
            app.lastError.value = e
            if (e.code in setOf("cancelled", "timeout", "unknown_credential", "unsupported", "app_not_linked")) {
                // Nothing was sent. A live order already used its preview, so fetch a fresh one before trying again.
                if (quote.mode == Mode.LIVE) runCatching { app.quote.value = app.data.quote(quote.ticker, quote.side, quote.asked, quote.planId) }
                nav.navigate("preview") { popUpTo("progress") { inclusive = true } }
            } else nav.navigate("problem/${e.code}") { popUpTo("progress") { inclusive = true } }
        }
    }
    FlowScreen(stringResource(R.string.placing_order), null, mode = quote.mode) {
        item {
            Spacer(Modifier.height(24.dp))
            ProgressSteps(listOf(stringResource(R.string.step_placed), stringResource(R.string.step_signed), stringResource(R.string.step_executed), stringResource(R.string.step_settled)), done)
            Spacer(Modifier.height(24.dp))
            if (quote.mode == Mode.DEMO) Banner(BannerKind.WARN, stringResource(R.string.demo_caption))
        }
    }
}

@Composable
fun TradeProblem(nav: NavHostController, code: String) {
    val app = LocalApp.current
    val quote by app.quote.collectAsState()
    val err by app.lastError.collectAsState()
    val scope = rememberCoroutineScope()
    val (title, body) = when (code) {
        "quote_stale" -> R.string.p_stale_t to R.string.p_stale
        "insufficient_balance", "insufficient_shares" -> R.string.p_money_t to R.string.p_money
        "country_restricted" -> R.string.p_country_t to R.string.p_country
        else -> R.string.p_failed_t to R.string.p_failed
    }
    FlowScreen(stringResource(title), { nav.popBackStack() }, close = true, bottom = {
        when (code) {
            "quote_stale" -> PrimaryButton(stringResource(R.string.approve_again), {
                val q = quote ?: return@PrimaryButton
                scope.launch { runCatching { app.quote.value = app.data.quote(q.ticker, q.side, q.asked, q.planId); nav.navigate("preview") { popUpTo("problem/{code}") { inclusive = true } } } }
            })
            "insufficient_balance", "insufficient_shares" -> {
                PrimaryButton(stringResource(R.string.add_money), { nav.navigate("fund") })
                if (quote?.mode == Mode.LIVE) SecondaryButton(stringResource(R.string.switch_to_demo), { scope.launch { runCatching { app.data.setMode(Mode.DEMO) }; nav.popBackStack() } })
                SecondaryButton(stringResource(R.string.smaller_amount), { nav.popBackStack() })
            }
            "country_restricted" -> PrimaryButton(stringResource(R.string.learn_more), { nav.navigate("disclosures") })
            else -> {
                PrimaryButton(stringResource(R.string.check_status), { nav.reset("home"); nav.navigate("activity") })
                SecondaryButton(stringResource(R.string.contact), { nav.navigate("help") })
            }
        }
    }) {
        item { Text(stringResource(body), style = MaterialTheme.typography.bodyLarge, color = tokens.text) }
        err?.takeIf { it.code == code && it.message.isNotBlank() && code in setOf("insufficient_balance", "country_restricted") }?.let { e -> item { Spacer(Modifier.height(8.dp)); Banner(BannerKind.ERROR, e.message) } }
        if (code !in setOf("quote_stale", "insufficient_balance", "insufficient_shares", "country_restricted")) item {
            Spacer(Modifier.height(12.dp))
            Surface20 {
                Text(stringResource(R.string.order_id, quote?.id?.take(8) ?: "—"), fontFamily = Mono, color = tokens.text, style = MaterialTheme.typography.bodyMedium)
                Text(stringResource(R.string.error_code, err?.requestId ?: err?.code ?: code), fontFamily = Mono, color = tokens.text, style = MaterialTheme.typography.bodyMedium)
                err?.message?.takeIf { it.isNotBlank() }?.let { Text(it, color = tokens.textMuted, style = MaterialTheme.typography.bodyMedium) }
            }
        }
    }
}
