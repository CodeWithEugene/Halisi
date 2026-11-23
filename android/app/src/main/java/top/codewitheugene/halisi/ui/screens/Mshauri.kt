// S26 Mshauri (goal input, examples, history) and S27 Plan (allocation, risks, order cards, expiry).
package top.codewitheugene.halisi.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Fingerprint
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import top.codewitheugene.halisi.LocalApp
import top.codewitheugene.halisi.R
import top.codewitheugene.halisi.data.ApiException
import top.codewitheugene.halisi.lib.Format
import top.codewitheugene.halisi.ui.components.*
import top.codewitheugene.halisi.ui.theme.*
import java.time.Duration
import java.time.Instant

@Composable
fun Mshauri(nav: NavHostController) {
    val app = LocalApp.current
    val plans by app.data.plans.collectAsState()
    val scope = rememberCoroutineScope()
    var goal by rememberSaveable { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<ApiException?>(null) }
    val examples = listOf(stringResource(R.string.ex_save), "Nataka kuanza na \$10", stringResource(R.string.ex_low_risk))
    BandScreen(band = {
        Text(stringResource(R.string.tab_mshauri), style = MaterialTheme.typography.headlineLarge, color = Paper)
        Text(stringResource(R.string.mshauri_sub), style = MaterialTheme.typography.bodyMedium, color = Paper)
    }) {
        val pad = Modifier.padding(horizontal = Gutter)
        item { Box(pad) { Banner(BannerKind.INFO, stringResource(R.string.mshauri_intro)) } }
        item {
            Column(pad.padding(top = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                OutlinedTextField(goal, { goal = it.take(500) }, Modifier.fillMaxWidth(), minLines = 3, label = { Text(stringResource(R.string.your_goal)) })
                FilterChips(examples.map { it to it }, "") { goal = it }
                error?.let { Banner(BannerKind.ERROR, it.message) }
                PrimaryButton(stringResource(if (busy) R.string.thinking else R.string.make_plan), {
                    busy = true; error = null
                    scope.launch {
                        try { val p = app.data.plan(goal); nav.navigate("plan/${p.id}") } catch (e: ApiException) { error = e } finally { busy = false }
                    }
                }, enabled = goal.isNotBlank() && !busy)
            }
        }
        if (plans.isNotEmpty()) item { Box(pad) { SectionTitle(stringResource(R.string.past_plans)) } }
        plans.map { app.data.planById(it.id) ?: it }.forEach { p -> item(p.id) { Box(pad.padding(bottom = 8.dp)) { Surface20({ nav.navigate("plan/${p.id}") }) { Text(p.goal, style = MaterialTheme.typography.titleMedium, color = tokens.text); Text(p.summary, color = tokens.textMuted, style = MaterialTheme.typography.bodyMedium) } } } }
        if (app.data.isFake) item { SampleDataNote() }
    }
}

@Composable
fun PlanScreen(nav: NavHostController, id: String) {
    val app = LocalApp.current
    val plan = app.data.planById(id) ?: run { SystemState(nav, "notfound"); return }
    var left by remember { mutableLongStateOf(Duration.between(Instant.now(), plan.expiresAt).seconds) }
    LaunchedEffect(plan.id) { while (left > 0) { delay(1000); left = Duration.between(Instant.now(), plan.expiresAt).seconds.coerceAtLeast(0) } }
    val approved = plan.approvedAt
    val expired = left <= 0 && approved == null
    FlowScreen(stringResource(R.string.plan_title), { nav.popBackStack() }, bottom = {
        Text(when {
            approved != null -> stringResource(R.string.plan_approved, Format.timeEat(approved))
            expired -> stringResource(R.string.plan_expired)
            else -> stringResource(R.string.plan_expires, Format.mmss(left))
        }, style = MaterialTheme.typography.bodyMedium, color = tokens.textMuted)
        SecondaryButton(stringResource(R.string.ask_again), { nav.popBackStack() })
    }) {
        item {
            Text(plan.summary, style = MaterialTheme.typography.headlineMedium, color = tokens.text)
            Spacer(Modifier.height(8.dp))
            Text(stringResource(R.string.plan_meta, plan.horizon, plan.risk), style = MaterialTheme.typography.bodyMedium, color = tokens.textMuted)
            Spacer(Modifier.height(16.dp))
            AllocationBar(plan.allocations.map { it.ticker to it.pct })
            Spacer(Modifier.height(8.dp))
        }
        plan.allocations.forEach { a ->
            item { Row(Modifier.padding(vertical = 6.dp)) { Text("${a.ticker} · ${a.pct}%", style = MaterialTheme.typography.titleMedium, color = tokens.text, modifier = Modifier.width(110.dp)); Text(a.why, style = MaterialTheme.typography.bodyMedium, color = tokens.textMuted) } }
        }
        item { SectionTitle(stringResource(R.string.orders)) }
        plan.orders.forEach { o ->
            item(o.ticker) {
                Surface20 {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        TickerDisc(o.ticker); Spacer(Modifier.width(12.dp))
                        Column(Modifier.weight(1f)) { Text(o.ticker, style = MaterialTheme.typography.titleMedium, color = tokens.text); Text(Format.usd(o.usd), color = tokens.textMuted) }
                        RealPriceBadge(o.badge)
                    }
                    if (approved != null) Row { Spacer(Modifier.weight(1f)); LimeStamp(stringResource(R.string.order_bought)) }
                    else PrimaryButton(stringResource(R.string.approve_with_fingerprint), { nav.navigate("trade/buy/${o.ticker}?usd=${o.usd.toPlainString()}") }, enabled = !expired, icon = Icons.Filled.Fingerprint)
                }
                Spacer(Modifier.height(8.dp))
            }
        }
        item { SectionTitle(stringResource(R.string.risks)) }
        plan.risks.forEach { r -> item { Text("• $r", style = MaterialTheme.typography.bodyMedium, color = tokens.text, modifier = Modifier.padding(vertical = 2.dp)) } }
        item { Spacer(Modifier.height(12.dp)); Banner(BannerKind.INFO, stringResource(R.string.not_advice)) }
        if (app.data.isFake) item { SampleDataNote() }
    }
}
