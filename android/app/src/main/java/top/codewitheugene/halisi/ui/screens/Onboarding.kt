// S01–S06: splash, welcome, before you start, create wallet, wallet ready, sign in.
package top.codewitheugene.halisi.ui.screens

import android.provider.Settings
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Fingerprint
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.activity.compose.LocalActivity
import androidx.navigation.NavHostController
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import top.codewitheugene.halisi.LocalApp
import top.codewitheugene.halisi.R
import top.codewitheugene.halisi.data.ApiException
import top.codewitheugene.halisi.data.Me
import top.codewitheugene.halisi.ui.components.*
import top.codewitheugene.halisi.ui.reset
import top.codewitheugene.halisi.ui.theme.*

/** True when the user turned animations off (Settings › Accessibility › Remove animations). */
@Composable
fun reducedMotion(): Boolean {
    val ctx = LocalContext.current
    return remember { Settings.Global.getFloat(ctx.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f }
}

@Composable
private fun limeWord(before: String, lime: String, after: String) = buildAnnotatedString {
    append(before); withStyle(SpanStyle(color = Lime)) { append(lime) }; append(after)
}

@Composable
fun Welcome(nav: NavHostController) {
    val app = LocalApp.current
    val pager = rememberPagerState { 3 }
    val scope = rememberCoroutineScope()
    val slides = listOf(
        Triple(limeWord(stringResource(R.string.welcome1_a), stringResource(R.string.welcome1_lime), stringResource(R.string.welcome1_b)), Icons.Filled.Lock, stringResource(R.string.welcome1_visual)),
        Triple(limeWord("", stringResource(R.string.welcome2_lime), stringResource(R.string.welcome2_b)), Icons.Filled.Fingerprint, stringResource(R.string.welcome2_visual)),
        Triple(limeWord("", stringResource(R.string.welcome3_lime), stringResource(R.string.welcome3_b)), Icons.Filled.Fingerprint, stringResource(R.string.welcome3_visual)),
    )
    SystemBars(lightIcons = true)
    Column(Modifier.fillMaxSize().background(Indigo).systemBarsPadding().padding(Gutter)) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Image(painterResource(R.drawable.halisi_mark_on_indigo), null, Modifier.size(36.dp))
            Spacer(Modifier.weight(1f))
            if (pager.currentPage < 2) LinkButton(stringResource(R.string.skip), onClick = { scope.launch { pager.animateScrollToPage(2) } }, color = Paper)
        }
        HorizontalPager(pager, Modifier.weight(1f)) { i ->
            val headline = slides[i].first
            Column(Modifier.fillMaxSize(), verticalArrangement = Arrangement.Center) {
                OnboardingArt(listOf(Art.MARKETS, Art.FINGERPRINT, Art.MSHAURI)[i])
                Spacer(Modifier.height(32.dp))
                Text(headline, style = MaterialTheme.typography.headlineLarge, color = Paper)
            }
        }
        Row(Modifier.fillMaxWidth().padding(vertical = 16.dp), horizontalArrangement = Arrangement.Center) {
            repeat(3) { Box(Modifier.padding(4.dp).size(if (it == pager.currentPage) 10.dp else 8.dp).clip(CircleShape).background(if (it == pager.currentPage) Lime else Paper.copy(alpha = 0.4f))) }
        }
        PrimaryButton(stringResource(R.string.create_my_wallet), { app.welcomed = true; nav.navigate("before") }, onIndigo = true)
        Spacer(Modifier.height(8.dp))
        SecondaryButton(stringResource(R.string.have_wallet), { app.welcomed = true; nav.navigate("signin") }, onIndigo = true)
    }
}

private val BLOCKED = setOf("US", "GB")

private fun flag(cc: String) = if (cc.length == 2 && cc.all { it in 'A'..'Z' }) cc.map { String(Character.toChars(0x1F1E6 + (it - 'A'))) }.joinToString("") else "🌍"
private fun countryName(cc: String) = java.util.Locale("", cc).getDisplayCountry(java.util.Locale.getDefault()).ifBlank { cc }

@Composable
private fun CountryPicker(onPick: (String) -> Unit, onDismiss: () -> Unit) {
    var q by remember { mutableStateOf("") }
    val all = remember { java.util.Locale.getISOCountries().map { it to countryName(it) }.sortedBy { it.second } }
    AlertDialog(onDismiss, confirmButton = {}, dismissButton = { TextButton(onDismiss) { Text(stringResource(R.string.cancel)) } },
        title = { Text(stringResource(R.string.country_label)) },
        text = {
            Column {
                OutlinedTextField(q, { q = it.take(40) }, Modifier.fillMaxWidth(), label = { Text(stringResource(R.string.country_search)) }, singleLine = true)
                androidx.compose.foundation.lazy.LazyColumn(Modifier.heightIn(max = 360.dp)) {
                    all.filter { it.second.contains(q, ignoreCase = true) || it.first.equals(q, ignoreCase = true) }.forEach { (cc, name) ->
                        item(cc) {
                            Text(flag(cc) + "  " + name, color = tokens.text, style = MaterialTheme.typography.bodyLarge,
                                modifier = Modifier.fillMaxWidth().clickable(role = Role.Button) { onPick(cc) }.heightIn(min = 48.dp).padding(vertical = 12.dp))
                        }
                    }
                }
            }
        })
}

@Composable
fun BeforeYouStart(nav: NavHostController) {
    val app = LocalApp.current
    var country by rememberSaveable { mutableStateOf<String?>(null) }
    var picking by remember { mutableStateOf(false) }
    var ipBlocked by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { if (country == null) country = app.detectCountry() }
    LaunchedEffect(Unit) { ipBlocked = app.ipAllowed() == false }
    var agreed by rememberSaveable { mutableStateOf(false) }
    var email by rememberSaveable { mutableStateOf("") }
    var joined by rememberSaveable { mutableStateOf(false) }
    val restricted = country in BLOCKED || ipBlocked
    if (picking) CountryPicker({ country = it; app.countryOverride = it; picking = false }) { picking = false }
    FlowScreen(stringResource(R.string.before_title), { nav.popBackStack() }, bottom = {
        if (!restricted) PrimaryButton(stringResource(R.string.continue_), { nav.navigate("create") }, enabled = agreed && country != null)
    }) {
        item { Box(Modifier.fillMaxWidth().padding(bottom = 12.dp), contentAlignment = Alignment.Center) { OnboardingArt(Art.GLOBE) } }
        item {
            Surface20 {
                Text(stringResource(R.string.country_label), style = MaterialTheme.typography.labelMedium, color = tokens.textMuted)
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(country?.let { flag(it) + "  " + countryName(it) } ?: stringResource(R.string.country_detecting),
                        style = MaterialTheme.typography.titleMedium, color = tokens.text, modifier = Modifier.weight(1f))
                    LinkButton(stringResource(R.string.change), onClick = { picking = true })
                }
            }
            Spacer(Modifier.height(12.dp))
            val c = country
            if (c != null && restricted) {
                Banner(BannerKind.ERROR, stringResource(R.string.restricted_country))
                Spacer(Modifier.height(12.dp))
                OutlinedTextField(email, { email = it.take(120) }, Modifier.fillMaxWidth(), label = { Text(stringResource(R.string.waitlist_email)) }, singleLine = true)
                Spacer(Modifier.height(8.dp))
                // shortcut: waitlist sign-ups aren't sent anywhere yet; add POST /api/waitlist with the web app.
                PrimaryButton(stringResource(R.string.join_waitlist), { joined = true }, enabled = email.contains('@') && !joined)
                if (joined) Text(stringResource(R.string.waitlist_thanks), color = tokens.textMuted, style = MaterialTheme.typography.bodyMedium)
            } else if (c != null) LimeStamp(stringResource(R.string.you_are_in, countryName(c)))
        }
        if (!restricted) {
            listOf(R.string.disc_prototype_t to R.string.disc_prototype, R.string.disc_tokens_t to R.string.disc_tokens, R.string.disc_risk_t to R.string.disc_risk).forEach { (t, b) ->
                item { Spacer(Modifier.height(12.dp)); Surface20 { Text(stringResource(t), style = MaterialTheme.typography.titleMedium, color = tokens.text); Text(stringResource(b), style = MaterialTheme.typography.bodyMedium, color = tokens.textMuted) } }
            }
            item {
                Row(Modifier.fillMaxWidth().padding(top = 12.dp).toggleable(agreed, role = Role.Checkbox) { agreed = it }.heightIn(min = 48.dp), verticalAlignment = Alignment.CenterVertically) {
                    Checkbox(agreed, null); Spacer(Modifier.width(8.dp)); Text(stringResource(R.string.i_understand), color = tokens.text, style = MaterialTheme.typography.bodyLarge)
                }
            }
        }
    }
}

/** Demo without a wallet: no passkey, no server account. Used when passkeys can't run on this phone. */
fun demoMe(name: String?) = Me(id = "demo", displayName = name?.takeIf { it.isNotBlank() })

@Composable
fun CreateWallet(nav: NavHostController) {
    val app = LocalApp.current
    val activity = LocalActivity.current!!
    val scope = rememberCoroutineScope()
    var name by rememberSaveable { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<ApiException?>(null) }
    FlowScreen(stringResource(R.string.create_title), { nav.popBackStack() }, bottom = {
        PrimaryButton(stringResource(if (busy) R.string.waiting_passkey else R.string.create_with_fingerprint), {
            busy = true; error = null
            scope.launch {
                try { app.signedIn(app.passkeys.register(activity, name), demo = false); nav.reset("ready") }
                catch (e: ApiException) { error = e } finally { busy = false }
            }
        }, enabled = !busy, icon = Icons.Filled.Fingerprint)
        SecondaryButton(stringResource(R.string.demo_without_wallet), { app.signedIn(demoMe(name), demo = true); nav.reset("ready") })
    }) {
        item {
            OnboardingArt(Art.FINGERPRINT, Modifier.padding(vertical = 16.dp))
            Text(stringResource(R.string.create_line), style = MaterialTheme.typography.bodyLarge, color = tokens.text)
            Spacer(Modifier.height(16.dp))
            OutlinedTextField(name, { name = it.take(40) }, Modifier.fillMaxWidth(), label = { Text(stringResource(R.string.display_name_optional)) }, singleLine = true)
        }
        error?.let { e ->
            item {
                Spacer(Modifier.height(16.dp))
                Banner(BannerKind.ERROR, e.message + (e.requestId?.let { "\n" + "Error code: $it" } ?: ""),
                    action = if (e.code == "exists") stringResource(R.string.sign_in_instead) else null) { nav.navigate("signin") }
                if (e.code in setOf("unsupported", "app_not_linked")) Text(stringResource(R.string.device_key_note), style = MaterialTheme.typography.bodyMedium, color = tokens.textMuted, modifier = Modifier.padding(top = 8.dp))
            }
        }
    }
}

@Composable
fun AddressRow(chain: String, address: String?) {
    val clip = androidx.compose.ui.platform.LocalClipboardManager.current
    Surface20 {
        Text(chain, style = MaterialTheme.typography.labelMedium, color = tokens.textMuted)
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(address ?: stringResource(R.string.demo_no_address), fontFamily = Mono, style = MaterialTheme.typography.bodyMedium, color = tokens.text, modifier = Modifier.weight(1f), maxLines = 2)
            if (address != null) LinkButton(stringResource(R.string.copy), onClick = { clip.setText(androidx.compose.ui.text.AnnotatedString(address)) })
        }
    }
}

@Composable
fun WalletReady(nav: NavHostController) {
    val app = LocalApp.current
    val s by app.session.collectAsState()
    val wallets = s?.me?.wallets.orEmpty()
    FlowScreen(stringResource(R.string.ready_title), null, bottom = {
        PrimaryButton(stringResource(R.string.explore_markets), { nav.reset("home"); nav.navigate("markets") })
        SecondaryButton(stringResource(R.string.add_real_money), { nav.reset("home"); nav.navigate("fund") })
    }) {
        item { OnboardingArt(Art.WALLET, Modifier.padding(top = 8.dp)) }
        item { Box(Modifier.fillMaxWidth().padding(vertical = 16.dp), contentAlignment = Alignment.Center) { LimeStamp(stringResource(R.string.ready_stamp)) } }
        item { AddressRow("Solana", wallets.firstOrNull { it.chainFamily.startsWith("sol") }?.address); Spacer(Modifier.height(8.dp)) }
        item { AddressRow("EVM (Base, Robinhood chain)", wallets.firstOrNull { !it.chainFamily.startsWith("sol") }?.address); Spacer(Modifier.height(16.dp)) }
        item { Banner(BannerKind.INFO, stringResource(R.string.demo_credit)) }
    }
}

@Composable
fun SignIn(nav: NavHostController, expired: Boolean) {
    val app = LocalApp.current
    val activity = LocalActivity.current!!
    val scope = rememberCoroutineScope()
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<ApiException?>(null) }
    SystemBars(lightIcons = true)
    Column(Modifier.fillMaxSize().background(tokens.canvas)) {
        Column(Modifier.fillMaxWidth().background(Indigo).statusBarsPadding().padding(Gutter).padding(vertical = 40.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Image(painterResource(R.drawable.halisi_mark_on_indigo), null, Modifier.size(48.dp)); Spacer(Modifier.width(12.dp))
                Image(painterResource(R.drawable.halisi_wordmark_on_dark), stringResource(R.string.app_name), Modifier.height(32.dp))
            }
            Spacer(Modifier.height(20.dp))
            Text(stringResource(R.string.karibu_tena), style = MaterialTheme.typography.headlineLarge, color = Paper)
        }
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(Gutter), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            if (expired) Banner(BannerKind.WARN, stringResource(R.string.session_ended))
            error?.let { Banner(BannerKind.ERROR, it.message + (it.requestId?.let { id -> "\nError code: $id" } ?: "")) }
            PrimaryButton(stringResource(if (busy) R.string.waiting_passkey else R.string.sign_in_passkey), {
                busy = true; error = null
                scope.launch {
                    try { app.signedIn(app.passkeys.signIn(activity), demo = false); nav.reset("home") }
                    catch (e: ApiException) { error = e } finally { busy = false }
                }
            }, enabled = !busy, icon = Icons.Filled.Fingerprint)
            SecondaryButton(stringResource(R.string.create_new_wallet), { nav.navigate("before") })
            SecondaryButton(stringResource(R.string.demo_without_wallet), { app.signedIn(demoMe(null), demo = true); nav.reset("home") })
            SecondaryButton(stringResource(R.string.help), { nav.navigate("help") })
        }
    }
}
