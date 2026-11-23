// S07 Home: header band with totals and quick actions, then holdings, real-price watch, receipts, market hours.
package top.codewitheugene.halisi.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.ReceiptLong
import androidx.compose.material.icons.filled.ShoppingCart
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import top.codewitheugene.halisi.LocalApp
import top.codewitheugene.halisi.R
import top.codewitheugene.halisi.data.Mode
import top.codewitheugene.halisi.data.Receipt
import top.codewitheugene.halisi.lib.Format
import top.codewitheugene.halisi.lib.Side
import top.codewitheugene.halisi.ui.tab
import top.codewitheugene.halisi.ui.components.*
import top.codewitheugene.halisi.ui.theme.*

@Composable
fun Home(nav: NavHostController) {
    val app = LocalApp.current
    val session by app.session.collectAsState()
    val account by app.data.account.collectAsState()
    val (load, retry) = rememberLoad(Unit) { app.data.stocks() }
    val stocks = (load as? Load.Ok)?.value
    val total = account.cash + holdingsValue(account, stocks)
    val change = todayChange(account, stocks)
    val name = session?.me?.displayName

    BandScreen(bandHeight = 220.dp, band = {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Avatar(session?.demo == true, name, 40.dp)
            Spacer(Modifier.width(10.dp))
            Text(if (name != null) stringResource(R.string.karibu_name, name) else stringResource(R.string.karibu), color = Paper,
                style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
            ModeChip(account.mode, onBand = true)
        }
        Spacer(Modifier.height(16.dp))
        Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
            Text(stringResource(R.string.total_value), color = Paper.copy(alpha = 0.8f), style = MaterialTheme.typography.bodyMedium)
            Text(Format.usd(total), color = Paper, style = MaterialTheme.typography.displayLarge)
            Text(stringResource(R.string.today, Format.signedUsd(change)), color = if (change.signum() >= 0) Lime else Paper, style = MaterialTheme.typography.labelMedium)
        }
        Spacer(Modifier.height(16.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            QuickAction(Icons.Filled.ShoppingCart, stringResource(R.string.qa_buy), { nav.tab("markets") })
            QuickAction(Icons.Filled.AccountBalanceWallet, stringResource(R.string.qa_fund), { nav.navigate("fund") })
            QuickAction(Icons.Filled.AutoAwesome, stringResource(R.string.tab_mshauri), { nav.tab("mshauri") })
            QuickAction(Icons.Filled.ReceiptLong, stringResource(R.string.qa_receipts), { nav.navigate("activity") })
        }
    }) {
        val pad = Modifier.padding(horizontal = Gutter)
        if (account.mode == Mode.DEMO) item { Box(pad) { Banner(BannerKind.WARN, stringResource(R.string.demo_banner), stringResource(R.string.go_live)) { nav.navigate("fund") } } }
        item { Box(pad) { SectionTitle(stringResource(R.string.your_holdings), stringResource(R.string.see_all)) { nav.tab("portfolio") } } }
        val mine = account.holdings.filter { it.mode == account.mode }
        when {
            load is Load.Loading -> item { Box(pad) { Skeleton(3) } }
            load is Load.Err -> item { Box(pad) { ErrorState(load.error, retry) } }
            mine.isEmpty() -> item { Box(pad) { EmptyState(stringResource(R.string.holdings_empty), stringResource(R.string.start_spy)) { nav.navigate("stock/SPY") } } }
            else -> mine.take(3).forEach { h ->
                val s = stocks!!.first { it.ticker == h.ticker }
                item(h.ticker) { Box(pad) { StockRow(s, { nav.navigate("holding/${h.ticker}") }, Format.usd(h.shares.multiply(s.price).setScale(2, java.math.RoundingMode.HALF_EVEN))) } }
            }
        }
        item { Box(pad) { SectionTitle(stringResource(R.string.real_price_watch), stringResource(R.string.tab_markets)) { nav.tab("markets") } } }
        if (stocks != null) stocks.filter { it.tags.contains(top.codewitheugene.halisi.data.Tag.KENYA) }.take(4).forEach { s ->
            item("w" + s.ticker) { Box(pad) { StockRow(s, { nav.navigate("stock/${s.ticker}") }) } }
        }
        item { Box(pad) { SectionTitle(stringResource(R.string.latest_receipts)) } }
        val receipts = account.receipts.values.sortedByDescending { it.time }.take(2)
        if (receipts.isEmpty()) item { Box(pad) { EmptyState(stringResource(R.string.receipts_empty)) } }
        receipts.forEach { r -> item("r" + r.id) { Box(pad) { ReceiptRow(r) { nav.navigate("receipt/${r.id}") } } } }
        item { Box(pad) { MarketStatusLine() } }
        if (app.data.isFake) item { Box(pad) { SampleDataNote() } }
    }
}

/** Demo sessions show a stock photo (licenses/IMAGES.md); real accounts show their initial. */
@Composable
fun Avatar(demo: Boolean, name: String?, size: androidx.compose.ui.unit.Dp) {
    if (demo) androidx.compose.foundation.Image(androidx.compose.ui.res.painterResource(R.drawable.demo_avatar), null,
        Modifier.size(size).clip(CircleShape).border(2.dp, Paper, CircleShape), contentScale = androidx.compose.ui.layout.ContentScale.Crop)
    else Box(Modifier.size(size).clip(CircleShape).background(Paper), contentAlignment = Alignment.Center) {
        Text((name?.firstOrNull() ?: 'H').uppercase(), color = Indigo, fontWeight = FontWeight.ExtraBold)
    }
}

@Composable
fun ReceiptRow(r: Receipt, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().heightIn(min = 56.dp).clip(Card20).clickable(role = Role.Button, onClick = onClick).padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        TickerDisc(r.ticker, 40.dp)
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(stringResource(if (r.side == Side.BUY) R.string.bought_x else R.string.sold_x, r.name), style = MaterialTheme.typography.titleMedium, color = tokens.text)
            Text(Format.timeEat(r.time) + " · " + r.id, style = MaterialTheme.typography.bodySmall, color = tokens.textMuted)
        }
        Text(Format.usd(r.usd), style = MaterialTheme.typography.titleMedium.copy(fontFeatureSettings = TNUM), color = tokens.text)
    }
}
