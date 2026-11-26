// S21 Add money, S22 Receive USDC, S23 Ask family abroad, S24 From M-Pesa (guide), S25 Deposit arrived.
package top.codewitheugene.halisi.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.PhoneAndroid
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import top.codewitheugene.halisi.LocalApp
import top.codewitheugene.halisi.R
import top.codewitheugene.halisi.data.ApiException
import top.codewitheugene.halisi.data.Funding
import top.codewitheugene.halisi.data.Ramp
import top.codewitheugene.halisi.lib.Format
import top.codewitheugene.halisi.ui.components.*
import top.codewitheugene.halisi.ui.reset
import top.codewitheugene.halisi.ui.theme.*
import java.math.BigDecimal

@Composable
fun AddMoney(nav: NavHostController) {
    FlowScreen(stringResource(R.string.add_money), { nav.popBackStack() }) {
        item { Banner(BannerKind.INFO, stringResource(R.string.never_holds)) ; Spacer(Modifier.height(12.dp)) }
        listOf(
            Triple(Icons.Filled.Download, R.string.receive_usdc to R.string.receive_usdc_sub, "fund/receive"),
            Triple(Icons.Filled.Groups, R.string.ask_family to R.string.ask_family_sub, "fund/family"),
            Triple(Icons.Filled.PhoneAndroid, R.string.from_mpesa to R.string.from_mpesa_sub, "fund/mpesa"),
        ).forEachIndexed { i, (icon, text, route) ->
            item {
                Surface20({ nav.navigate(route) }) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(icon, null, tint = tokens.text); Spacer(Modifier.width(12.dp))
                        Text(stringResource(text.first), style = MaterialTheme.typography.titleMedium, color = tokens.text, modifier = Modifier.weight(1f))
                        if (i == 0) LimeStamp(stringResource(R.string.recommended))
                    }
                    Text(stringResource(text.second), style = MaterialTheme.typography.bodyMedium, color = tokens.textMuted)
                }
                Spacer(Modifier.height(12.dp))
            }
        }
        // Card / PayPal ramps are hidden: screens.md shows them only when ramps are enabled, and none are.
    }
}

/** The user's deposit address on [network], or null for a demo session (which has no real wallet). */
@Composable
fun walletAddress(network: String): String? {
    val s by LocalApp.current.session.collectAsState()
    return s?.me?.wallets?.firstOrNull { if (network == "solana") it.chainFamily.startsWith("sol") else !it.chainFamily.startsWith("sol") }?.address
}

@Composable
fun ReceiveUsdc(nav: NavHostController) {
    val app = LocalApp.current
    val ctx = LocalContext.current
    val clip = LocalClipboardManager.current
    val session by app.session.collectAsState()
    var network by rememberSaveable { mutableStateOf("solana") }
    val address = walletAddress(network)
    val netName = if (network == "solana") "Solana" else "Base"
    var funding by remember { mutableStateOf<Funding?>(null) }
    var error by remember { mutableStateOf<ApiException?>(null) }
    // Watch the balance while this screen is open; a rise means a deposit landed (it also shows in Activity).
    if (session?.demo == false) LaunchedEffect(Unit) {
        var first: BigDecimal? = null
        while (true) {
            try {
                val f = app.data.fund(); funding = f; error = null
                val total = f.total
                if (total != null && first != null && total > first) { nav.navigate("fund/arrived/${(total - first).toPlainString()}"); break }
                if (first == null) first = total
            } catch (e: ApiException) { error = e }
            delay(15_000)
        }
    }
    FlowScreen(stringResource(R.string.receive_usdc), { nav.popBackStack() }) {
        item {
            Segmented(listOf("solana" to "Solana", "base" to "Base"), network) { network = it }
            Spacer(Modifier.height(16.dp))
            Surface20 {
                if (address != null) {
                    QrCode(address, Modifier.fillMaxWidth(0.7f).align(Alignment.CenterHorizontally))
                    Text(address, fontFamily = Mono, style = MaterialTheme.typography.bodyMedium, color = tokens.text)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        SecondaryButton(stringResource(R.string.copy), { clip.setText(AnnotatedString(address)) }, Modifier.weight(1f))
                        SecondaryButton(stringResource(R.string.share), {
                            ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, address), null))
                        }, Modifier.weight(1f))
                    }
                    val bal = funding?.let { if (network == "solana") it.solana else it.base }
                    Text(stringResource(R.string.usdc_balance, netName, bal?.let(Format::usdc) ?: "…"), style = MaterialTheme.typography.bodyLarge, color = tokens.text)
                } else Banner(BannerKind.INFO, stringResource(R.string.demo_no_address_long))
            }
            Spacer(Modifier.height(12.dp))
            Banner(BannerKind.WARN, stringResource(R.string.send_on_only, netName))
            error?.let { Spacer(Modifier.height(12.dp)); Banner(BannerKind.ERROR, errorMessage(it) + (it.requestId?.let { id -> "\n" + stringResource(R.string.error_code, id) } ?: "")) }
            if (address != null) {
                Spacer(Modifier.height(16.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp); Spacer(Modifier.width(10.dp))
                    Text(stringResource(R.string.waiting_deposit), style = MaterialTheme.typography.bodyLarge, color = tokens.text)
                }
            }
        }
    }
}

@Composable
fun AskFamily(nav: NavHostController) {
    val ctx = LocalContext.current
    val clip = LocalClipboardManager.current
    val address = walletAddress("solana")
    val msg = stringResource(R.string.family_message, address ?: stringResource(R.string.demo_no_address))
    fun share(pkg: String?) {
        val i = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, msg)
        if (pkg != null) i.setPackage(pkg)
        runCatching { ctx.startActivity(i) }.onFailure { ctx.startActivity(Intent.createChooser(i.setPackage(null), null)) }
    }
    FlowScreen(stringResource(R.string.ask_family), { nav.popBackStack() }) {
        item {
            Text(stringResource(R.string.family_intro), style = MaterialTheme.typography.bodyLarge, color = tokens.text)
            Spacer(Modifier.height(12.dp))
            Surface20 { Text(msg, style = MaterialTheme.typography.bodyMedium, color = tokens.text) }
            Spacer(Modifier.height(12.dp))
            PrimaryButton(stringResource(R.string.share_whatsapp), { share("com.whatsapp") })
            Spacer(Modifier.height(8.dp))
            SecondaryButton(stringResource(R.string.share_sms), { runCatching { ctx.startActivity(Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:")).putExtra("sms_body", msg)) } })
            Spacer(Modifier.height(8.dp))
            SecondaryButton(stringResource(R.string.copy), { clip.setText(AnnotatedString(msg)) })
        }
    }
}

@Composable
fun MpesaGuide(nav: NavHostController) {
    FlowScreen(stringResource(R.string.from_mpesa), { nav.popBackStack() }) {
        item { MpesaDirect() }
        item { SectionTitle(stringResource(R.string.mpesa_other)) }
        item { Text(stringResource(R.string.mpesa_intro), style = MaterialTheme.typography.bodyLarge, color = tokens.text) }
        listOf(R.string.mpesa_1, R.string.mpesa_2, R.string.mpesa_3).forEachIndexed { i, s ->
            item { Spacer(Modifier.height(10.dp)); Surface20 { Text("${i + 1}. " + stringResource(s), style = MaterialTheme.typography.bodyLarge, color = tokens.text) } }
        }
        item { Spacer(Modifier.height(12.dp)); Text(stringResource(R.string.mpesa_ramps), style = MaterialTheme.typography.bodyLarge, color = tokens.text) }
        item { Spacer(Modifier.height(12.dp)); Banner(BannerKind.WARN, stringResource(R.string.mpesa_risk)) }
    }
}

/** M-Pesa → PayPal → True Markets onramp: the USDC lands in the person's own wallet. */
@Composable
private fun MpesaDirect() {
    val app = LocalApp.current
    val ctx = LocalContext.current
    val prefs = remember { ctx.getSharedPreferences("halisi", android.content.Context.MODE_PRIVATE) }
    val scope = rememberCoroutineScope()
    var amount by rememberSaveable { mutableStateOf("10") }
    var method by rememberSaveable { mutableStateOf("PAYPAL") }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<ApiException?>(null) }
    // The last top-up, so its status shows when the person comes back from PayPal.
    val rampId = remember { prefs.getString("ramp", null) }
    var ramp by remember { mutableStateOf<Ramp?>(null) }
    if (rampId != null) LaunchedEffect(rampId) {
        while (true) {
            ramp = runCatching { app.data.ramp(rampId) }.getOrNull() ?: ramp
            if (ramp?.status in setOf("completed", "failed", "expired")) break
            delay(10_000)
        }
    }
    val valid = Regex("""\d{1,3}(\.\d{1,2})?""").matches(amount) && amount.toBigDecimal().let { it >= BigDecimal(5) && it <= BigDecimal(500) }
    Surface20 {
        Text(stringResource(R.string.mpesa_direct), style = MaterialTheme.typography.titleMedium, color = tokens.text)
        listOf(R.string.mpesa_direct_1, R.string.mpesa_direct_2, R.string.mpesa_direct_3).forEachIndexed { i, s ->
            Text("${i + 1}. " + stringResource(s), style = MaterialTheme.typography.bodyMedium, color = tokens.text)
        }
        ramp?.let { r ->
            val usdc = (r.usdc ?: r.usd).toPlainString()
            when (r.status) {
                "completed" -> Banner(BannerKind.INFO, stringResource(R.string.ramp_done, usdc))
                "failed" -> Banner(BannerKind.ERROR, stringResource(R.string.ramp_failed, r.failureReason ?: ""))
                "expired" -> Banner(BannerKind.INFO, stringResource(R.string.ramp_expired))
                else -> Banner(BannerKind.INFO, stringResource(if (r.status == "pending") R.string.ramp_settling else R.string.ramp_waiting, Format.usd(r.usd)))
            }
        }
        OutlinedTextField(amount, { v -> amount = v.filter { it.isDigit() || it == '.' }.take(6) }, Modifier.fillMaxWidth(), singleLine = true,
            label = { Text(stringResource(R.string.ramp_amount)) }, isError = !valid,
            keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(keyboardType = androidx.compose.ui.text.input.KeyboardType.Decimal))
        Segmented(listOf("PAYPAL" to "PayPal", "GOOGLE_PAY" to stringResource(R.string.ramp_card)), method) { method = it }
        error?.let { Banner(BannerKind.ERROR, errorMessage(it) + (it.requestId?.let { id -> "\n" + stringResource(R.string.error_code, id) } ?: "")) }
        PrimaryButton(stringResource(if (busy) R.string.ramp_opening else R.string.ramp_continue), {
            busy = true; error = null
            scope.launch {
                try {
                    val (id, url) = app.data.startRamp(amount, method)
                    prefs.edit().putString("ramp", id).apply()
                    ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                } catch (e: ApiException) { error = e } finally { busy = false }
            }
        }, enabled = valid && !busy)
        Text(stringResource(R.string.ramp_note), style = MaterialTheme.typography.bodySmall, color = tokens.textMuted)
    }
}

@Composable
fun DepositArrived(nav: NavHostController, usdc: String) {
    FlowScreen(stringResource(R.string.deposit_title), { nav.reset("home") }, close = true, bottom = {
        PrimaryButton(stringResource(R.string.buy), { nav.reset("home"); nav.navigate("markets") })
    }) {
        item {
            Box(Modifier.fillMaxWidth().padding(vertical = 32.dp), contentAlignment = Alignment.Center) { LimeStamp(stringResource(R.string.deposit_received, usdc)) }
            Text(stringResource(R.string.now_live), style = MaterialTheme.typography.headlineMedium, color = tokens.text)
        }
    }
}
