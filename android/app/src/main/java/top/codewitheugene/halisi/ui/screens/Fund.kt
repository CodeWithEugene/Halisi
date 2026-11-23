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
import kotlinx.coroutines.launch
import top.codewitheugene.halisi.LocalApp
import top.codewitheugene.halisi.R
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
    val scope = rememberCoroutineScope()
    var network by rememberSaveable { mutableStateOf("solana") }
    val address = walletAddress(network)
    val netName = if (network == "solana") "Solana" else "Base"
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
                } else Banner(BannerKind.INFO, stringResource(R.string.demo_no_address_long))
            }
            Spacer(Modifier.height(12.dp))
            Banner(BannerKind.WARN, stringResource(R.string.send_on_only, netName))
            Spacer(Modifier.height(16.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp); Spacer(Modifier.width(10.dp))
                Text(stringResource(R.string.waiting_deposit), style = MaterialTheme.typography.bodyLarge, color = tokens.text)
            }
            // shortcut: no balance watcher yet (needs a server wallet-balance route); the demo button stands in for an arriving deposit.
            if (app.data.isFake) {
                Spacer(Modifier.height(16.dp))
                SecondaryButton(stringResource(R.string.simulate_deposit), { scope.launch { app.data.simulateDeposit(BigDecimal("25.00")); nav.navigate("fund/arrived/25.00") } })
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
        item { Text(stringResource(R.string.mpesa_intro), style = MaterialTheme.typography.bodyLarge, color = tokens.text) }
        listOf(R.string.mpesa_1, R.string.mpesa_2, R.string.mpesa_3).forEachIndexed { i, s ->
            item { Spacer(Modifier.height(10.dp)); Surface20 { Text("${i + 1}. " + stringResource(s), style = MaterialTheme.typography.bodyLarge, color = tokens.text) } }
        }
        item { Spacer(Modifier.height(12.dp)); Banner(BannerKind.WARN, stringResource(R.string.mpesa_risk)) }
        item { Spacer(Modifier.height(12.dp)); Banner(BannerKind.INFO, stringResource(R.string.mpesa_soon)) }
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
            Spacer(Modifier.height(12.dp))
            Banner(BannerKind.WARN, stringResource(R.string.demo_deposit_note))
        }
    }
}
