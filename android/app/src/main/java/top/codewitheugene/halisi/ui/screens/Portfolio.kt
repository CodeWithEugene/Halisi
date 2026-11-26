// S15 Halisi Receipt, S18 Portfolio, S19 Holding detail, S20 Activity.
package top.codewitheugene.halisi.ui.screens

import android.content.Intent
import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.ArrowDownward
import androidx.compose.material.icons.filled.ArrowUpward
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.NorthEast
import androidx.compose.material.icons.filled.People
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import top.codewitheugene.halisi.LocalApp
import top.codewitheugene.halisi.R
import top.codewitheugene.halisi.data.ActivityKind
import top.codewitheugene.halisi.data.Activity
import top.codewitheugene.halisi.data.Mode
import top.codewitheugene.halisi.data.Receipt
import top.codewitheugene.halisi.lib.Format
import top.codewitheugene.halisi.lib.Side
import top.codewitheugene.halisi.ui.components.*
import top.codewitheugene.halisi.ui.reset
import top.codewitheugene.halisi.ui.tab
import top.codewitheugene.halisi.ui.theme.*
import android.net.Uri
import java.math.BigDecimal
import java.math.RoundingMode

@Composable
private fun MonoLine(label: String, value: String, struck: Boolean = false) {
    Row(Modifier.fillMaxWidth().padding(vertical = 3.dp)) {
        Text(label, fontFamily = Mono, style = MaterialTheme.typography.bodySmall, color = tokens.textMuted, modifier = Modifier.weight(1f))
        Text(value, fontFamily = Mono, style = MaterialTheme.typography.bodySmall, color = tokens.text, textAlign = TextAlign.End, modifier = Modifier.weight(1.5f),
            textDecoration = if (struck) TextDecoration.LineThrough else null)
    }
}

@Composable
fun ReceiptScreen(nav: NavHostController, id: String) {
    val app = LocalApp.current
    BackHandler { nav.reset("home") } // system back on the final receipt returns to Home
    val (load, retry) = rememberLoad(id) { app.data.receipt(id) }
    when (load) {
        is Load.Ok -> ReceiptCard(nav, load.value)
        else -> FlowScreen(stringResource(R.string.receipt_title), { nav.reset("home") }, close = true) {
            item { if (load is Load.Err) ErrorState(load.error, retry) else Skeleton(4) }
        }
    }
}

@Composable
private fun ReceiptCard(nav: NavHostController, r: Receipt) {
    val ctx = LocalContext.current
    val reduced = reducedMotion()
    val stamp = remember { Animatable(if (reduced) 1f else 0.96f) }
    LaunchedEffect(Unit) { stamp.animateTo(1f, tween(200)) }
    val verb = stringResource(if (r.side == Side.BUY) R.string.verb_bought else R.string.verb_sold)
    FlowScreen(stringResource(R.string.receipt_title), { nav.reset("home") }, mode = r.mode, close = true, bottom = {
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            SecondaryButton(stringResource(R.string.share), {
                val text = ctx.getString(R.string.share_text, verb, Format.shares(r.shares), r.name, Format.usd(r.usd), r.shareUrl)
                ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null))
            }, Modifier.weight(1f))
            PrimaryButton(stringResource(R.string.done), { nav.reset("home") }, Modifier.weight(1f))
        }
        SecondaryButton(stringResource(R.string.buy_more), { nav.reset("home"); nav.navigate("trade/buy/${r.ticker}") })
    }) {
        item {
            Column(Modifier.scale(stamp.value)) {
                Box(Modifier.fillMaxWidth().padding(vertical = 8.dp), contentAlignment = Alignment.Center) { LimeStamp(stringResource(R.string.halisi_receipt)) }
                Text(stringResource(R.string.receipt_headline, verb, Format.shares(r.shares), r.name, Format.usd(r.usd)), style = MaterialTheme.typography.headlineMedium,
                    color = tokens.text, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
                Text(stringResource(if (r.mode == Mode.DEMO) R.string.demo_watermark else R.string.live_watermark), style = MaterialTheme.typography.labelMedium,
                    color = if (r.mode == Mode.DEMO) tokens.warn else tokens.text, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(top = 4.dp))
                if (r.estimated) Text(stringResource(R.string.estimate_note), style = MaterialTheme.typography.bodySmall, color = tokens.textMuted,
                    textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(top = 4.dp))
                Spacer(Modifier.height(16.dp))
                Surface20 {
                    MonoLine(stringResource(R.string.r_receipt_id), r.id)
                    MonoLine(stringResource(R.string.r_fill), "${Format.shares(r.shares)} @ ${Format.price(r.fillPrice)}")
                    MonoLine(if (r.referenceFrom == "gateway") stringResource(R.string.r_ref_gateway)
                        else stringResource(R.string.r_ref_quote, r.quotedAt?.let(Format::timeEat) ?: "?"), Format.price(r.reference))
                    MonoLine(stringResource(R.string.r_slippage), Format.bps(r.slippageBps))
                    MonoLine(stringResource(R.string.fee), Format.usd(r.fee))
                    MonoLine(stringResource(R.string.listing), "${r.listing.chain.label} · ${r.listing.symbol}")
                    Text(r.route, fontFamily = Mono, style = MaterialTheme.typography.bodySmall, color = tokens.textMuted)
                    Divider()
                    Text(stringResource(R.string.r_listings), fontFamily = Mono, style = MaterialTheme.typography.bodySmall, color = tokens.textMuted)
                    r.snapshot.forEach { l ->
                        MonoLine((if (l.symbol == r.listing.symbol) "✓ " else "  ") + "${l.chain} ${l.symbol}", Format.price(l.price), struck = l.stale)
                        if (l.stale) Text(stringResource(R.string.r_stale), fontFamily = Mono, style = MaterialTheme.typography.bodySmall, color = tokens.warn)
                    }
                    Text(stringResource(R.string.r_saved, Format.usd(r.savedUsd)), fontFamily = Mono, style = MaterialTheme.typography.bodySmall, color = tokens.text)
                    Divider()
                    MonoLine(stringResource(R.string.r_time), Format.timeEat(r.time))
                    if (r.txUrl != null) LinkButton(stringResource(R.string.r_open_tx)) { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(r.txUrl))) }
                    else MonoLine(stringResource(R.string.r_tx), stringResource(if (r.mode == Mode.DEMO) R.string.r_no_tx else R.string.r_tx_pending))
                    Text(stringResource(R.string.r_approved), fontFamily = Mono, style = MaterialTheme.typography.bodySmall, color = tokens.text)
                }
            }
        }
    }
}

@Composable
fun Portfolio(nav: NavHostController) {
    val app = LocalApp.current
    val account by app.data.account.collectAsState()
    var mode by rememberSaveable { mutableStateOf(account.mode) }
    val (load, retry) = rememberLoad(mode) { app.data.portfolio(mode) }
    val p = (load as? Load.Ok)?.value
    BandScreen(band = {
        Text(stringResource(R.string.tab_portfolio), style = MaterialTheme.typography.headlineLarge, color = Paper)
        Spacer(Modifier.height(8.dp))
        Text(p?.let { Format.usd(it.total) } ?: "…", style = MaterialTheme.typography.displayLarge, color = Paper)
        if (p != null) Text(stringResource(R.string.pnl_line, Format.signedUsd(p.unrealized), Format.signedUsd(p.realized), Format.usd(p.cash)),
            style = MaterialTheme.typography.bodyMedium, color = Paper)
    }) {
        val pad = Modifier.padding(horizontal = Gutter)
        item { Box(pad) { Segmented(listOf(Mode.LIVE to stringResource(R.string.mode_live), Mode.DEMO to stringResource(R.string.mode_demo)), mode) { mode = it } } }
        when {
            load is Load.Loading -> item { Box(pad.padding(top = 16.dp)) { Skeleton(4) } }
            load is Load.Err -> item { Box(pad) { ErrorState(load.error, retry) } }
            p!!.holdings.isEmpty() -> item { Box(pad) { EmptyState(stringResource(if (mode == Mode.LIVE) R.string.live_empty else R.string.holdings_empty), stringResource(R.string.start_spy)) { nav.navigate("stock/SPY") } } }
            else -> {
                item {
                    Column(pad.padding(top = 16.dp)) {
                        val total = p.invested.max(BigDecimal.ONE)
                        AllocationBar(p.holdings.map { h -> h.ticker to h.value.multiply(BigDecimal(100)).divide(total, 0, RoundingMode.HALF_EVEN).toInt() })
                    }
                }
                item { Box(pad) { SectionTitle(stringResource(R.string.holdings)) } }
                p.holdings.forEach { h ->
                    item(h.ticker) {
                        Box(pad) {
                            Surface20({ nav.navigate("holding/${h.ticker}") }) {
                                Row { Text(h.name, style = MaterialTheme.typography.titleMedium, color = tokens.text, modifier = Modifier.weight(1f)); Text(Format.usd(h.value), style = MaterialTheme.typography.titleMedium.copy(fontFeatureSettings = TNUM), color = tokens.text) }
                                Text(sharesLine(h), style = MaterialTheme.typography.bodyMedium, color = tokens.textMuted)
                            }
                        }
                        Spacer(Modifier.height(8.dp))
                    }
                }
            }
        }
        item { Box(pad) { SecondaryButton(stringResource(R.string.see_activity), { nav.navigate("activity") }) } }
    }
}

@Composable
fun HoldingDetail(nav: NavHostController, ticker: String) {
    val app = LocalApp.current
    val account by app.data.account.collectAsState()
    val (load, retry) = rememberLoad(ticker) { app.data.refresh() }
    val h = account.holdings.firstOrNull { it.ticker == ticker }
    FlowScreen(h?.name ?: ticker, { nav.popBackStack() }, mode = account.mode, bottom = {
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            if (h != null) SecondaryButton(stringResource(R.string.sell), { nav.navigate("trade/sell/$ticker") }, Modifier.weight(1f))
            PrimaryButton(stringResource(R.string.buy_more), { nav.navigate("trade/buy/$ticker") }, Modifier.weight(1f))
        }
    }) {
        when {
            load is Load.Loading && h == null -> item { Skeleton(3) }
            load is Load.Err -> item { ErrorState(load.error, retry) }
            h == null -> item { EmptyState(stringResource(R.string.no_position)) }
            else -> {
                item {
                    Text(Format.usd(h.value), style = MaterialTheme.typography.displayLarge, color = tokens.text)
                    Spacer(Modifier.height(8.dp))
                    Surface20 {
                        listOfNotNull(R.string.shares to Format.shares(h.shares), h.cost?.let { R.string.cost_basis to Format.usd(it) },
                            h.pnl?.let { R.string.pnl to Format.signedUsd(it) }).forEach { (l, v) ->
                            Row { Text(stringResource(l), color = tokens.textMuted, modifier = Modifier.weight(1f)); Text(v, color = tokens.text, style = MaterialTheme.typography.bodyLarge.copy(fontFeatureSettings = TNUM)) }
                        }
                    }
                }
                item { SectionTitle(stringResource(R.string.qa_receipts)) }
                account.activity.filter { it.title == ticker && it.receiptId != null }.forEach { a -> item(a.id) { ActivityRow(a) { nav.navigate("receipt/${a.receiptId}") } } }
            }
        }
    }
}

@Composable
private fun statusText(s: String) = when (s) {
    "complete" -> stringResource(R.string.st_settled); "received" -> stringResource(R.string.st_received)
    "failed", "canceled" -> stringResource(R.string.st_failed); else -> stringResource(R.string.st_pending)
}

@Composable
fun ActivityRow(a: Activity, onClick: (() -> Unit)?) {
    Row(Modifier.fillMaxWidth().heightIn(min = 56.dp).clip(Card20).clickable(role = Role.Button, enabled = onClick != null) { onClick?.invoke() }.padding(vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically) {
        Icon(when (a.kind) { ActivityKind.BUY -> Icons.Filled.ArrowDownward; ActivityKind.SELL -> Icons.Filled.ArrowUpward; ActivityKind.DEPOSIT -> Icons.Filled.AccountBalanceWallet },
            null, tint = tokens.text, modifier = Modifier.clip(Card20).background(tokens.surface).padding(10.dp))
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(stringResource(when (a.kind) { ActivityKind.BUY -> R.string.bought_x; ActivityKind.SELL -> R.string.sold_x; ActivityKind.DEPOSIT -> R.string.deposit_x }, a.title),
                style = MaterialTheme.typography.titleMedium, color = tokens.text)
            Text(Format.timeEat(a.time) + " · " + statusText(a.status) + " · " + stringResource(if (a.mode == Mode.DEMO) R.string.mode_demo else R.string.mode_live),
                style = MaterialTheme.typography.bodySmall, color = tokens.textMuted)
        }
        val sign = if (a.kind == ActivityKind.BUY) "−" else "+"
        Text(a.usd?.let { sign + Format.usd(it) } ?: "—", style = MaterialTheme.typography.titleMedium.copy(fontFeatureSettings = TNUM),
            color = if (sign == "+") tokens.gain else tokens.text)
    }
}

private enum class ActFilter { ALL, BUYS, SELLS, DEPOSITS }

@Composable
fun ActivityScreen(nav: NavHostController) {
    val app = LocalApp.current
    val account by app.data.account.collectAsState()
    val (load, retry) = rememberLoad(Unit) { app.data.refresh() }
    var f by rememberSaveable { mutableStateOf(ActFilter.ALL) }
    // shortcut: shows the newest 20 orders plus deposits; page with /activity?cursor= when people have more history.
    val rows = account.activity.filter {
        when (f) { ActFilter.ALL -> true; ActFilter.BUYS -> it.kind == ActivityKind.BUY; ActFilter.SELLS -> it.kind == ActivityKind.SELL
            ActFilter.DEPOSITS -> it.kind == ActivityKind.DEPOSIT }
    }
    FlowScreen(stringResource(R.string.activity), { nav.popBackStack() }) {
        item {
            FilterChips(listOf(ActFilter.ALL to stringResource(R.string.f_all), ActFilter.BUYS to stringResource(R.string.f_buys), ActFilter.SELLS to stringResource(R.string.f_sells),
                ActFilter.DEPOSITS to stringResource(R.string.f_deposits)), f) { f = it }
            Spacer(Modifier.height(8.dp))
        }
        when {
            load is Load.Loading && rows.isEmpty() -> item { Skeleton(4) }
            load is Load.Err -> item { ErrorState(load.error, retry) }
            rows.isEmpty() -> item { EmptyState(stringResource(R.string.activity_empty), stringResource(R.string.tab_markets)) { nav.tab("markets") } }
            else -> rows.forEach { a -> item(a.id) { ActivityRow(a, a.receiptId?.let { id -> { nav.navigate("receipt/$id") } }) } }
        }
    }
}
