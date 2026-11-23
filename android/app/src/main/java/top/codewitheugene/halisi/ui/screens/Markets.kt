// S08 Markets, S09 Stock detail with the Real-Price Check, S10 the explainer sheet.
package top.codewitheugene.halisi.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.StarBorder
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import top.codewitheugene.halisi.LocalApp
import top.codewitheugene.halisi.R
import top.codewitheugene.halisi.data.Range
import top.codewitheugene.halisi.data.Tag
import top.codewitheugene.halisi.lib.Badge
import top.codewitheugene.halisi.lib.Format
import top.codewitheugene.halisi.ui.components.*
import top.codewitheugene.halisi.ui.theme.*

private enum class Filter { ALL, ETF, TECH, KENYA, WATCH }

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun Markets(nav: NavHostController) {
    val app = LocalApp.current
    val account by app.data.account.collectAsState()
    val watch by app.data.watchlist.collectAsState()
    var refresh by remember { mutableIntStateOf(0) }
    val (load, retry) = rememberLoad(refresh) { app.data.stocks() }
    var query by rememberSaveable { mutableStateOf("") }
    var filter by rememberSaveable { mutableStateOf(Filter.ALL) }
    PullToRefreshBox(isRefreshing = load is Load.Loading && refresh > 0, onRefresh = { refresh++ }) {
        BandScreen(band = {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(stringResource(R.string.tab_markets), style = MaterialTheme.typography.headlineLarge, color = Paper, modifier = Modifier.weight(1f))
                ModeChip(account.mode, onBand = true)
            }
        }) {
            item {
                Column(Modifier.padding(horizontal = Gutter), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    OutlinedTextField(query, { query = it.take(40) }, Modifier.fillMaxWidth(), placeholder = { Text(stringResource(R.string.search_hint)) },
                        leadingIcon = { Icon(Icons.Filled.Search, null) }, singleLine = true, shape = MaterialTheme.shapes.small)
                    FilterChips(listOf(Filter.ALL to stringResource(R.string.f_all), Filter.ETF to stringResource(R.string.f_etfs), Filter.TECH to stringResource(R.string.f_tech),
                        Filter.KENYA to stringResource(R.string.f_kenya), Filter.WATCH to stringResource(R.string.f_watch)), filter) { filter = it }
                    MarketStatusLine()
                }
            }
            when (load) {
                is Load.Loading -> item { Box(Modifier.padding(horizontal = Gutter)) { Skeleton(6) } }
                is Load.Err -> item { Box(Modifier.padding(horizontal = Gutter)) { ErrorState(load.error, retry) } }
                is Load.Ok -> {
                    val q = query.trim().lowercase()
                    val shown = load.value.filter { s ->
                        (q.isEmpty() || s.name.lowercase().contains(q) || s.ticker.lowercase().contains(q)) && when (filter) {
                            Filter.ALL -> true; Filter.ETF -> Tag.ETF in s.tags; Filter.TECH -> Tag.TECH in s.tags
                            Filter.KENYA -> Tag.KENYA in s.tags; Filter.WATCH -> s.ticker in watch
                        }
                    }
                    if (shown.isEmpty()) item { Box(Modifier.padding(horizontal = Gutter)) { EmptyState(stringResource(R.string.search_empty, query)) } }
                    shown.forEach { s -> item(s.ticker) { Box(Modifier.padding(horizontal = Gutter)) { StockRow(s, { nav.navigate("stock/${s.ticker}") }) } } }
                    if (app.data.isFake) item { SampleDataNote() }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StockDetail(nav: NavHostController, ticker: String) {
    val app = LocalApp.current
    val account by app.data.account.collectAsState()
    val watch by app.data.watchlist.collectAsState()
    var range by rememberSaveable { mutableStateOf(Range.D1) }
    var explainer by remember { mutableStateOf(false) }
    val (load, retry) = rememberLoad(ticker) { app.data.stock(ticker) }
    val (chart, _) = rememberLoad(ticker to range) { app.data.chart(ticker, range) }
    val stock = (load as? Load.Ok)?.value
    val holding = account.holdings.firstOrNull { it.ticker == ticker && it.mode == account.mode }

    FlowScreen(stock?.name ?: ticker, { nav.popBackStack() }, mode = account.mode, actions = {
        val on = ticker in watch
        IconButton({ app.data.toggleWatch(ticker) }) {
            Icon(if (on) Icons.Filled.Star else Icons.Filled.StarBorder, stringResource(if (on) R.string.a11y_unwatch else R.string.a11y_watch), tint = tokens.text)
        }
    }, bottom = if (stock == null) null else ({
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            if (holding != null) SecondaryButton(stringResource(R.string.sell), { nav.navigate("trade/sell/$ticker") }, Modifier.weight(1f))
            PrimaryButton(stringResource(R.string.buy), { nav.navigate("trade/buy/$ticker") }, Modifier.weight(1f))
        }
    })) {
        when (load) {
            is Load.Loading -> item { Skeleton(4) }
            is Load.Err -> item { ErrorState(load.error, retry) }
            is Load.Ok -> {
                val s = load.value
                val c = s.check
                item {
                    Text(Format.price(s.price), style = MaterialTheme.typography.displayLarge, color = tokens.text)
                    ChangeText(s.changePct)
                    Spacer(Modifier.height(12.dp))
                    Segmented(listOf(Range.D1 to "1D", Range.W1 to "1W", Range.M1 to "1M", Range.Y1 to "1Y"), range) { range = it }
                    Spacer(Modifier.height(12.dp))
                    val pts = (chart as? Load.Ok)?.value.orEmpty()
                    val summary = if (pts.size > 1) stringResource(R.string.chart_summary, Format.price(pts.first().toBigDecimal()), Format.price(pts.last().toBigDecimal())) else ""
                    LineChart(pts, summary)
                }
                item {
                    Spacer(Modifier.height(16.dp))
                    Surface20 {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(stringResource(R.string.real_price_check), style = MaterialTheme.typography.titleLarge, color = tokens.text, modifier = Modifier.weight(1f))
                            RealPriceBadge(c.badge)
                        }
                        Text(
                            if (c.badge == Badge.DIFFER) stringResource(R.string.listings_differ, Format.pctPlain(c.spreadPct))
                            else stringResource(R.string.listings_agree, c.rows.size, Format.pctPlain(c.spreadPct)),
                            style = MaterialTheme.typography.bodyLarge, color = tokens.text,
                        )
                        Text(stringResource(R.string.real_price_is, Format.price(c.realPrice)), style = MaterialTheme.typography.bodyMedium, color = tokens.textMuted)
                        Spacer(Modifier.height(4.dp))
                        ListingTable(c)
                        SecondaryButton(stringResource(R.string.what_is_this), { explainer = true })
                    }
                }
                item {
                    SectionTitle(stringResource(R.string.about))
                    Text(stringResource(R.string.about_body, s.name, s.listings.size), style = MaterialTheme.typography.bodyLarge, color = tokens.text)
                }
                if (holding != null) item {
                    SectionTitle(stringResource(R.string.your_position))
                    Surface20({ nav.navigate("holding/$ticker") }) {
                        val value = holding.shares.multiply(s.price).setScale(2, java.math.RoundingMode.HALF_EVEN)
                        Text(Format.usd(value), style = MaterialTheme.typography.headlineMedium.copy(fontFeatureSettings = TNUM), color = tokens.text)
                        Text(stringResource(R.string.shares_pnl, Format.shares(holding.shares), Format.signedUsd(value - holding.cost)), color = tokens.textMuted, style = MaterialTheme.typography.bodyMedium)
                    }
                }
                if (app.data.isFake) item { SampleDataNote() }
            }
        }
    }
    if (explainer) ModalBottomSheet({ explainer = false }, containerColor = tokens.canvas) { RealPriceExplainer() }
}

/** S10: how Halisi compares listings and what each badge means. */
@Composable
fun RealPriceExplainer() {
    val ctx = LocalContext.current
    Column(Modifier.padding(horizontal = Gutter).padding(bottom = 32.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text(stringResource(R.string.explainer_title), style = MaterialTheme.typography.headlineMedium, color = tokens.text)
        Text(stringResource(R.string.explainer_how), style = MaterialTheme.typography.bodyLarge, color = tokens.text)
        listOf(Badge.REAL to R.string.explain_real, Badge.CHECK to R.string.explain_check, Badge.DIFFER to R.string.explain_differ, Badge.CLOSED to R.string.explain_closed).forEach { (b, t) ->
            Row(verticalAlignment = Alignment.CenterVertically) { RealPriceBadge(b); Spacer(Modifier.width(10.dp)); Text(stringResource(t), style = MaterialTheme.typography.bodyMedium, color = tokens.text) }
        }
        Text(stringResource(R.string.explainer_closed), style = MaterialTheme.typography.bodyMedium, color = tokens.textMuted)
        SecondaryButton(stringResource(R.string.weekly_gap_data), { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://halisi.codewitheugene.top/learn/tokenized-stock-price-gaps"))) })
    }
}
