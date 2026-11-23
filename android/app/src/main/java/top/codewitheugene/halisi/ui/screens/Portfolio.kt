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
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import top.codewitheugene.halisi.LocalApp
import top.codewitheugene.halisi.R
import top.codewitheugene.halisi.data.ActivityKind
import top.codewitheugene.halisi.data.Mode
import top.codewitheugene.halisi.lib.Format
import top.codewitheugene.halisi.lib.Side
import top.codewitheugene.halisi.ui.components.*
import top.codewitheugene.halisi.ui.reset
import top.codewitheugene.halisi.ui.tab
import top.codewitheugene.halisi.ui.theme.*
import java.math.BigDecimal
import java.math.RoundingMode

@Composable
private fun MonoLine(label: String, value: String) {
    Row(Modifier.fillMaxWidth().padding(vertical = 3.dp)) {
        Text(label, fontFamily = Mono, style = MaterialTheme.typography.bodySmall, color = tokens.textMuted, modifier = Modifier.weight(1f))
        Text(value, fontFamily = Mono, style = MaterialTheme.typography.bodySmall, color = tokens.text, textAlign = TextAlign.End, modifier = Modifier.weight(1.5f))
    }
}

@Composable
fun ReceiptScreen(nav: NavHostController, id: String) {
    val app = LocalApp.current
    val ctx = LocalContext.current
    val r = app.data.receipt(id)
    BackHandler { nav.reset("home") } // system back on the final receipt returns to Home
    val reduced = reducedMotion()
    val stamp = remember { Animatable(if (reduced) 1f else 0.96f) }
    LaunchedEffect(Unit) { stamp.animateTo(1f, tween(200)) }
    if (r == null) { SystemState(nav, "notfound"); return }
    val verb = stringResource(if (r.side == Side.BUY) R.string.verb_bought else R.string.verb_sold)
    FlowScreen(stringResource(R.string.receipt_title), { nav.reset("home") }, mode = r.mode, close = true, bottom = {
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            SecondaryButton(stringResource(R.string.share), {
                val text = ctx.getString(R.string.share_text, verb, Format.shares(r.shares), r.name, Format.usd(r.usd), "https://halisi.codewitheugene.top/r/${r.id}")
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
                if (r.mode == Mode.DEMO) Text(stringResource(R.string.demo_watermark), style = MaterialTheme.typography.labelMedium, color = tokens.warn,
                    textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(top = 4.dp))
                Spacer(Modifier.height(16.dp))
                Surface20 {
                    MonoLine(stringResource(R.string.r_reference), r.id)
                    MonoLine(stringResource(R.string.r_fill), "${Format.shares(r.shares)} @ ${Format.price(r.fillPrice)}")
                    MonoLine(stringResource(R.string.r_slippage), Format.bps(r.slippageBps))
                    MonoLine(stringResource(R.string.fee), Format.usd(r.fee))
                    MonoLine(stringResource(R.string.r_route), "${r.listing.chain.label} · ${r.listing.symbol}")
                    Divider()
                    Text(stringResource(R.string.r_listings), fontFamily = Mono, style = MaterialTheme.typography.bodySmall, color = tokens.textMuted)
                    r.snapshot.forEach { l -> MonoLine((if (l.symbol == r.listing.symbol) "✓ " else "  ") + "${l.chain.label} ${l.symbol}", Format.price(l.price)) }
                    if (r.savedUsd.signum() > 0) Text(stringResource(R.string.r_saved, Format.usd(r.savedUsd)), fontFamily = Mono, style = MaterialTheme.typography.bodySmall, color = tokens.text)
                    Divider()
                    MonoLine(stringResource(R.string.r_time), Format.timeEat(r.time))
                    MonoLine(stringResource(R.string.r_tx), r.txUrl ?: stringResource(R.string.r_no_tx))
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
    var mode by rememberSaveable { mutableStateOf(Mode.DEMO) }
    val (load, retry) = rememberLoad(Unit) { app.data.stocks() }
    val stocks = (load as? Load.Ok)?.value
    val view = account.copy(mode = mode)
    val holdings = account.holdings.filter { it.mode == mode }
    val invested = holdingsValue(view, stocks)
    val cost = holdings.fold(BigDecimal.ZERO) { s, h -> s + h.cost }
    val cash = if (mode == Mode.LIVE) account.liveCash else account.demoCash
    BandScreen(band = {
        Text(stringResource(R.string.tab_portfolio), style = MaterialTheme.typography.headlineLarge, color = Paper)
        Spacer(Modifier.height(8.dp))
        Text(Format.usd(invested + cash), style = MaterialTheme.typography.displayLarge, color = Paper)
        Text(stringResource(R.string.pnl_line, Format.signedUsd(invested - cost), Format.signedUsd(if (mode == Mode.DEMO) account.realized else BigDecimal.ZERO), Format.usd(cash)),
            style = MaterialTheme.typography.bodyMedium, color = Paper)
    }) {
        val pad = Modifier.padding(horizontal = Gutter)
        item { Box(pad) { Segmented(listOf(Mode.LIVE to stringResource(R.string.mode_live), Mode.DEMO to stringResource(R.string.mode_demo)), mode) { mode = it } } }
        when {
            load is Load.Loading -> item { Box(pad.padding(top = 16.dp)) { Skeleton(4) } }
            load is Load.Err -> item { Box(pad) { ErrorState(load.error, retry) } }
            holdings.isEmpty() -> item { Box(pad) { EmptyState(stringResource(if (mode == Mode.LIVE) R.string.live_empty else R.string.holdings_empty), stringResource(R.string.start_spy)) { nav.navigate("stock/SPY") } } }
            else -> {
                item {
                    Column(pad.padding(top = 16.dp)) {
                        val total = invested.max(BigDecimal.ONE)
                        AllocationBar(holdings.map { h -> h.ticker to h.shares.multiply(stocks!!.first { it.ticker == h.ticker }.price).multiply(BigDecimal(100)).divide(total, 0, RoundingMode.HALF_EVEN).toInt() })
                    }
                }
                item { Box(pad) { SectionTitle(stringResource(R.string.holdings)) } }
                holdings.forEach { h ->
                    val s = stocks!!.first { it.ticker == h.ticker }
                    val value = h.shares.multiply(s.price).setScale(2, RoundingMode.HALF_EVEN)
                    item(h.ticker) {
                        Box(pad) {
                            Surface20({ nav.navigate("holding/${h.ticker}") }) {
                                Row { Text(h.name, style = MaterialTheme.typography.titleMedium, color = tokens.text, modifier = Modifier.weight(1f)); Text(Format.usd(value), style = MaterialTheme.typography.titleMedium.copy(fontFeatureSettings = TNUM), color = tokens.text) }
                                Text(stringResource(R.string.shares_pnl, Format.shares(h.shares), Format.signedUsd(value - h.cost)), style = MaterialTheme.typography.bodyMedium, color = tokens.textMuted)
                            }
                        }
                        Spacer(Modifier.height(8.dp))
                    }
                }
            }
        }
        item { Box(pad) { SecondaryButton(stringResource(R.string.see_activity), { nav.navigate("activity") }) } }
        if (app.data.isFake) item { SampleDataNote() }
    }
}

@Composable
fun HoldingDetail(nav: NavHostController, ticker: String) {
    val app = LocalApp.current
    val account by app.data.account.collectAsState()
    val (load, retry) = rememberLoad(ticker) { app.data.stock(ticker) }
    val h = account.holdings.firstOrNull { it.ticker == ticker && it.mode == account.mode }
    FlowScreen(h?.name ?: ticker, { nav.popBackStack() }, mode = account.mode, bottom = {
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            if (h != null) SecondaryButton(stringResource(R.string.sell), { nav.navigate("trade/sell/$ticker") }, Modifier.weight(1f))
            PrimaryButton(stringResource(R.string.buy_more), { nav.navigate("trade/buy/$ticker") }, Modifier.weight(1f))
        }
    }) {
        when {
            load is Load.Loading -> item { Skeleton(3) }
            load is Load.Err -> item { ErrorState(load.error, retry) }
            h == null -> item { EmptyState(stringResource(R.string.no_position)) }
            else -> {
                val s = (load as Load.Ok).value
                val value = h.shares.multiply(s.price).setScale(2, RoundingMode.HALF_EVEN)
                item {
                    Text(Format.usd(value), style = MaterialTheme.typography.displayLarge, color = tokens.text)
                    Spacer(Modifier.height(8.dp))
                    Surface20 {
                        listOf(R.string.shares to Format.shares(h.shares), R.string.cost_basis to Format.usd(h.cost), R.string.pnl to Format.signedUsd(value - h.cost),
                            R.string.listing to "${h.listing.chain.label} · ${h.listing.symbol}").forEach { (l, v) ->
                            Row { Text(stringResource(l), color = tokens.textMuted, modifier = Modifier.weight(1f)); Text(v, color = tokens.text, style = MaterialTheme.typography.bodyLarge.copy(fontFeatureSettings = TNUM)) }
                        }
                    }
                }
                item { SectionTitle(stringResource(R.string.qa_receipts)) }
                account.receipts.values.filter { it.ticker == ticker }.sortedByDescending { it.time }.forEach { r -> item(r.id) { ReceiptRow(r) { nav.navigate("receipt/${r.id}") } } }
            }
        }
    }
}

@Composable
private fun statusText(s: String) = when (s) {
    "settled" -> stringResource(R.string.st_settled); "received" -> stringResource(R.string.st_received)
    "sent" -> stringResource(R.string.st_sent); "approved" -> stringResource(R.string.st_approved); else -> s
}

private enum class ActFilter { ALL, BUYS, SELLS, DEPOSITS, WITHDRAWALS, PLANS }

@Composable
fun ActivityScreen(nav: NavHostController) {
    val app = LocalApp.current
    val account by app.data.account.collectAsState()
    var f by rememberSaveable { mutableStateOf(ActFilter.ALL) }
    // shortcut: the fake list is in memory, so no cursor paging; the real API pages by cursor with LazyColumn's end-of-list trigger.
    val rows = account.activity.filter {
        when (f) { ActFilter.ALL -> true; ActFilter.BUYS -> it.kind == ActivityKind.BUY; ActFilter.SELLS -> it.kind == ActivityKind.SELL
            ActFilter.DEPOSITS -> it.kind == ActivityKind.DEPOSIT || it.kind == ActivityKind.FAMILY
            ActFilter.WITHDRAWALS -> it.kind == ActivityKind.WITHDRAWAL; ActFilter.PLANS -> it.kind == ActivityKind.PLAN }
    }
    FlowScreen(stringResource(R.string.activity), { nav.popBackStack() }) {
        item {
            FilterChips(listOf(ActFilter.ALL to stringResource(R.string.f_all), ActFilter.BUYS to stringResource(R.string.f_buys), ActFilter.SELLS to stringResource(R.string.f_sells),
                ActFilter.DEPOSITS to stringResource(R.string.f_deposits), ActFilter.WITHDRAWALS to stringResource(R.string.f_withdrawals),
                ActFilter.PLANS to stringResource(R.string.f_plans)), f) { f = it }
            Spacer(Modifier.height(8.dp))
        }
        if (rows.isEmpty()) item { EmptyState(stringResource(R.string.activity_empty), stringResource(R.string.tab_markets)) { nav.tab("markets") } }
        rows.forEach { a ->
            item(a.id) {
                Row(Modifier.fillMaxWidth().heightIn(min = 56.dp).clip(Card20).clickable(role = Role.Button, enabled = a.receiptId != null || a.planId != null) {
                    a.receiptId?.let { nav.navigate("receipt/$it") } ?: a.planId?.let { nav.navigate("plan/$it") } }.padding(vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically) {
                    Icon(when (a.kind) { ActivityKind.BUY -> Icons.Filled.ArrowDownward; ActivityKind.SELL -> Icons.Filled.ArrowUpward
                        ActivityKind.DEPOSIT -> Icons.Filled.AccountBalanceWallet; ActivityKind.FAMILY -> Icons.Filled.People
                        ActivityKind.WITHDRAWAL -> Icons.Filled.NorthEast; ActivityKind.PLAN -> Icons.Filled.AutoAwesome },
                        null, tint = tokens.text, modifier = Modifier.clip(Card20).background(tokens.surface).padding(10.dp))
                    Spacer(Modifier.width(12.dp))
                    Column(Modifier.weight(1f)) {
                        Text(stringResource(when (a.kind) { ActivityKind.BUY -> R.string.bought_x; ActivityKind.SELL -> R.string.sold_x; ActivityKind.DEPOSIT -> R.string.deposit_x
                            ActivityKind.FAMILY -> R.string.family_x; ActivityKind.WITHDRAWAL -> R.string.withdraw_x; ActivityKind.PLAN -> R.string.plan_x }, a.planId?.let { app.data.planById(it)?.goal } ?: a.title),
                            style = MaterialTheme.typography.titleMedium, color = tokens.text)
                        Text(Format.timeEat(a.time) + " · " + statusText(a.status) + (if (a.mode == Mode.DEMO) " · " + stringResource(R.string.mode_demo) else ""),
                            style = MaterialTheme.typography.bodySmall, color = tokens.textMuted)
                    }
                    val sign = when (a.kind) { ActivityKind.SELL, ActivityKind.DEPOSIT, ActivityKind.FAMILY -> "+"; ActivityKind.PLAN -> ""; else -> "−" }
                    Text(sign + Format.usd(a.usd), style = MaterialTheme.typography.titleMedium.copy(fontFeatureSettings = TNUM),
                        color = if (sign == "+") tokens.gain else tokens.text)
                }
            }
        }
    }
}
