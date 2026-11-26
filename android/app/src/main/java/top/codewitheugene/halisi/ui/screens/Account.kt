// S28 Account, S29 Security, S30 Disclosures, S31 Help, S33 System states.
package top.codewitheugene.halisi.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.ErrorOutline
import androidx.compose.material.icons.filled.SystemUpdate
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import kotlinx.coroutines.launch
import top.codewitheugene.halisi.BuildConfig
import top.codewitheugene.halisi.LocalApp
import top.codewitheugene.halisi.R
import top.codewitheugene.halisi.data.ApiException
import top.codewitheugene.halisi.data.Mode
import top.codewitheugene.halisi.ui.components.*
import top.codewitheugene.halisi.ui.reset
import top.codewitheugene.halisi.ui.theme.*

@Composable
private fun NavRow(label: String, value: String? = null, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().heightIn(min = 56.dp).clickable(role = Role.Button, onClick = onClick).padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(label, style = MaterialTheme.typography.titleMedium, color = tokens.text, modifier = Modifier.weight(1f))
        if (value != null) Text(value, style = MaterialTheme.typography.bodyMedium, color = tokens.textMuted)
        Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null, tint = tokens.textMuted)
    }
}

@Composable
fun AccountScreen(nav: NavHostController) {
    val app = LocalApp.current
    val session by app.session.collectAsState()
    val account by app.data.account.collectAsState()
    val theme by app.theme.collectAsState()
    val lang by app.language.collectAsState()
    val scope = rememberCoroutineScope()
    var modeError by remember { mutableStateOf<ApiException?>(null) }
    LaunchedEffect(session) { runCatching { app.data.refresh() } }
    BandScreen(band = {
        Text(stringResource(R.string.tab_account), style = MaterialTheme.typography.headlineLarge, color = Paper)
        Text(session?.me?.displayName ?: stringResource(R.string.halisi_wallet), style = MaterialTheme.typography.titleMedium, color = Paper)
        if (session?.demo == true) Text(stringResource(R.string.demo_session), style = MaterialTheme.typography.bodyMedium, color = Paper)
    }) {
        val pad = Modifier.padding(horizontal = Gutter)
        item {
            Column(pad, verticalArrangement = Arrangement.spacedBy(8.dp)) {
                SectionTitle(stringResource(R.string.wallet_addresses))
                AddressRow("Solana", walletAddress("solana"))
                AddressRow("EVM (Base, Robinhood chain)", walletAddress("evm"))
                SectionTitle(stringResource(R.string.mode))
                if (session?.demo == false) Segmented(listOf(Mode.DEMO to stringResource(R.string.mode_demo), Mode.LIVE to stringResource(R.string.mode_live)), account.mode) { m ->
                    if (m != account.mode) scope.launch { modeError = null; try { app.data.setMode(m) } catch (e: ApiException) { modeError = e } }
                } else ModeChip(account.mode, onBand = false)
                Text(stringResource(if (account.mode == Mode.LIVE) R.string.mode_explain_live else R.string.mode_explain), style = MaterialTheme.typography.bodyMedium, color = tokens.textMuted)
                modeError?.let { Banner(BannerKind.ERROR, errorMessage(it) + (it.requestId?.let { id -> "\n" + stringResource(R.string.error_code, id) } ?: ""), stringResource(R.string.add_money)) { nav.navigate("fund") } }
                Text(stringResource(R.string.limits), style = MaterialTheme.typography.bodyMedium, color = tokens.text)
                SectionTitle(stringResource(R.string.language))
                Segmented(listOf(null to stringResource(R.string.system), "en" to "English", "sw" to "Kiswahili"), lang) { app.setLanguage(it) }
                SectionTitle(stringResource(R.string.theme))
                Segmented(listOf(ThemeChoice.SYSTEM to stringResource(R.string.system), ThemeChoice.LIGHT to stringResource(R.string.light), ThemeChoice.DARK to stringResource(R.string.dark)), theme) { app.setTheme(it) }
                Spacer(Modifier.height(8.dp))
                NavRow(stringResource(R.string.security)) { nav.navigate("security") }
                Divider()
                NavRow(stringResource(R.string.disclosures)) { nav.navigate("disclosures") }
                Divider()
                NavRow(stringResource(R.string.help)) { nav.navigate("help") }
                Divider()
                NavRow(stringResource(R.string.about_app), "v" + BuildConfig.VERSION_NAME) { }
                Text(stringResource(R.string.prototype_notice), style = MaterialTheme.typography.bodySmall, color = tokens.textMuted)
                SecondaryButton(stringResource(R.string.sign_out), { scope.launch { app.signOut(); nav.reset("signin") } })
                Spacer(Modifier.height(24.dp))
            }
        }
    }
}

@Composable
fun Security(nav: NavHostController) {
    val app = LocalApp.current
    val session by app.session.collectAsState()
    FlowScreen(stringResource(R.string.security), { nav.popBackStack() }) {
        item {
            SectionTitle(stringResource(R.string.passkeys_here))
            Surface20 {
                Text(if (session?.demo == true) stringResource(R.string.no_passkey_demo) else stringResource(R.string.passkey_this_phone, android.os.Build.MODEL), style = MaterialTheme.typography.bodyLarge, color = tokens.text)
            }
            SectionTitle(stringResource(R.string.how_protected))
            Text(stringResource(R.string.how_protected_body), style = MaterialTheme.typography.bodyLarge, color = tokens.text)
            SectionTitle(stringResource(R.string.cant_do))
            Text(stringResource(R.string.cant_do_body), style = MaterialTheme.typography.bodyLarge, color = tokens.text)
            SectionTitle(stringResource(R.string.lost_device))
            Text(stringResource(R.string.lost_device_body), style = MaterialTheme.typography.bodyLarge, color = tokens.text)
        }
    }
}

@Composable
fun Disclosures(nav: NavHostController) {
    val ctx = LocalContext.current
    fun open(path: String) = ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://halisi.codewitheugene.top$path")))
    FlowScreen(stringResource(R.string.disclosures), { nav.popBackStack() }) {
        item {
            SectionTitle(stringResource(R.string.risk_disclosure))
            Text(stringResource(R.string.risk_body), style = MaterialTheme.typography.bodyLarge, color = tokens.text)
            SectionTitle(stringResource(R.string.tokenized_explained))
            Text(stringResource(R.string.disc_tokens), style = MaterialTheme.typography.bodyLarge, color = tokens.text)
            SecondaryButton(stringResource(R.string.read_more), { open("/learn/what-is-a-tokenized-stock") })
            SectionTitle(stringResource(R.string.terms_privacy))
            Text(stringResource(R.string.terms_body), style = MaterialTheme.typography.bodyLarge, color = tokens.text)
        }
    }
}

@Composable
fun Help(nav: NavHostController) {
    val ctx = LocalContext.current
    val faq = listOf(R.string.faq1_q to R.string.faq1_a, R.string.faq2_q to R.string.faq2_a, R.string.faq3_q to R.string.faq3_a, R.string.faq4_q to R.string.faq4_a)
    var open by rememberSaveable { mutableIntStateOf(-1) }
    FlowScreen(stringResource(R.string.help), { nav.popBackStack() }) {
        faq.forEachIndexed { i, (q, a) ->
            item {
                Surface20({ open = if (open == i) -1 else i }) {
                    Text(stringResource(q), style = MaterialTheme.typography.titleMedium, color = tokens.text)
                    if (open == i) Text(stringResource(a), style = MaterialTheme.typography.bodyMedium, color = tokens.text)
                }
                Spacer(Modifier.height(8.dp))
            }
        }
        item {
            SectionTitle(stringResource(R.string.contact))
            SecondaryButton("halisi.codewitheugene.top", { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://halisi.codewitheugene.top/"))) })
            SectionTitle(stringResource(R.string.tm_status))
            Text(stringResource(R.string.tm_status_body), style = MaterialTheme.typography.bodyMedium, color = tokens.textMuted)
            Spacer(Modifier.height(16.dp))
            Text(stringResource(R.string.system_screens), style = MaterialTheme.typography.labelMedium, color = tokens.textMuted)
            Column(Modifier.padding(top = 8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("maintenance", "update", "notfound", "server").forEach { k -> SecondaryButton(k, { nav.navigate("state/$k") }) }
            }
        }
    }
}

/** S33: maintenance, update required, not found and server down. The offline banner and skeletons live in Nav and Widgets. */
@Composable
fun SystemState(nav: NavHostController, kind: String) {
    val ctx = LocalContext.current
    val (icon, title, body) = when (kind) {
        "maintenance" -> Triple(Icons.Filled.Build, R.string.st_maint_t, R.string.st_maint)
        "update" -> Triple(Icons.Filled.SystemUpdate, R.string.st_update_t, R.string.st_update)
        "server" -> Triple(Icons.Filled.ErrorOutline, R.string.st_server_t, R.string.st_server)
        else -> Triple(Icons.Filled.ErrorOutline, R.string.st_404_t, R.string.st_404)
    }
    FlowScreen("", { nav.popBackStack() }, close = true, bottom = {
        when (kind) {
            "update" -> PrimaryButton(stringResource(R.string.update_now), { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://halisi.codewitheugene.top/"))) })
            "maintenance", "server" -> PrimaryButton(stringResource(R.string.retry), { nav.popBackStack() })
            else -> PrimaryButton(stringResource(R.string.go_home), { nav.reset("home") })
        }
    }) {
        item {
            Column(Modifier.fillMaxWidth().padding(top = 64.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Icon(icon, null, tint = tokens.text, modifier = Modifier.size(56.dp))
                Text(stringResource(title), style = MaterialTheme.typography.headlineMedium, color = tokens.text, textAlign = TextAlign.Center)
                Text(stringResource(body), style = MaterialTheme.typography.bodyLarge, color = tokens.textMuted, textAlign = TextAlign.Center)
            }
        }
    }
}
