// Navigation: onboarding, five tabs with a raised lime Mshauri disc, and full-screen flows with the tab bar hidden.
package top.codewitheugene.halisi.ui

import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.PieChart
import androidx.compose.material.icons.filled.ShowChart
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import top.codewitheugene.halisi.LocalApp
import top.codewitheugene.halisi.R
import top.codewitheugene.halisi.ui.components.Banner
import top.codewitheugene.halisi.ui.components.BannerKind
import top.codewitheugene.halisi.ui.screens.*
import top.codewitheugene.halisi.ui.theme.Ink
import top.codewitheugene.halisi.ui.theme.Lime
import top.codewitheugene.halisi.ui.theme.tokens

private data class Tab(val route: String, val label: Int, val icon: androidx.compose.ui.graphics.vector.ImageVector)
private val TABS = listOf(
    Tab("home", R.string.tab_home, Icons.Filled.Home), Tab("markets", R.string.tab_markets, Icons.Filled.ShowChart),
    Tab("mshauri", R.string.tab_mshauri, Icons.Filled.AutoAwesome), Tab("portfolio", R.string.tab_portfolio, Icons.Filled.PieChart),
    Tab("account", R.string.tab_account, Icons.Filled.AccountCircle),
)

/** Clears the back stack to [route] (used after sign-in, sign-out and "Done" on a receipt). */
fun NavHostController.reset(route: String) = navigate(route) { popUpTo(0) { inclusive = true }; launchSingleTop = true }

@Composable
fun HalisiNav() {
    val nav = rememberNavController()
    val app = LocalApp.current
    val online by app.online.collectAsState()
    val current = nav.currentBackStackEntryAsState().value?.destination?.route
    Column(Modifier.fillMaxSize().background(tokens.canvas)) {
        if (!online) Box(Modifier.statusBarsPadding().padding(horizontal = 8.dp, vertical = 4.dp)) {
            Banner(BannerKind.OFFLINE, stringResource(R.string.offline_banner))
        }
        Box(Modifier.weight(1f)) {
            NavHost(nav, "splash", enterTransition = { fadeIn() }, exitTransition = { fadeOut() }) {
                composable("splash") { Splash(nav) }
                composable("welcome") { Welcome(nav) }
                composable("before") { BeforeYouStart(nav) }
                composable("create") { CreateWallet(nav) }
                composable("ready") { WalletReady(nav) }
                composable("signin?expired={expired}") { SignIn(nav, it.arguments?.getString("expired") == "1") }

                composable("home") { Home(nav) }
                composable("markets") { Markets(nav) }
                composable("stock/{t}") { StockDetail(nav, it.arguments!!.getString("t")!!) }
                composable("trade/{side}/{t}?usd={usd}") { TradeAmount(nav, it.arguments!!.getString("side")!!, it.arguments!!.getString("t")!!, it.arguments?.getString("usd")) }
                composable("preview") { TradePreview(nav) }
                composable("progress") { TradeProgress(nav) }
                composable("receipt/{id}") { ReceiptScreen(nav, it.arguments!!.getString("id")!!) }
                composable("problem/{code}") { TradeProblem(nav, it.arguments!!.getString("code")!!) }

                composable("portfolio") { Portfolio(nav) }
                composable("holding/{t}") { HoldingDetail(nav, it.arguments!!.getString("t")!!) }
                composable("activity") { ActivityScreen(nav) }

                composable("fund") { AddMoney(nav) }
                composable("fund/receive") { ReceiveUsdc(nav) }
                composable("fund/family") { AskFamily(nav) }
                composable("fund/mpesa") { MpesaGuide(nav) }
                composable("fund/arrived/{usdc}") { DepositArrived(nav, it.arguments!!.getString("usdc")!!) }

                composable("mshauri") { Mshauri(nav) }
                composable("plan/{id}") { PlanScreen(nav, it.arguments!!.getString("id")!!) }

                composable("account") { AccountScreen(nav) }
                composable("security") { Security(nav) }
                composable("disclosures") { Disclosures(nav) }
                composable("help") { Help(nav) }
                composable("state/{kind}") { SystemState(nav, it.arguments!!.getString("kind")!!) }
            }
        }
        if (TABS.any { it.route == current }) TabBar(current!!) { nav.navigate(it) { popUpTo("home") { saveState = true }; launchSingleTop = true; restoreState = true } }
    }
}

@Composable
private fun TabBar(current: String, onSelect: (String) -> Unit) {
    Row(Modifier.fillMaxWidth().background(tokens.canvas).navigationBarsPadding().height(76.dp), verticalAlignment = Alignment.CenterVertically) {
        TABS.forEach { t ->
            val on = t.route == current
            val centre = t.route == "mshauri"
            Column(Modifier.weight(1f).selectable(on, role = Role.Tab) { onSelect(t.route) }.padding(vertical = 6.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                if (centre) Box(Modifier.offset(y = (-14).dp).size(48.dp).clip(CircleShape).background(Lime), contentAlignment = Alignment.Center) {
                    Icon(t.icon, null, tint = Ink)
                } else Box(Modifier.clip(CircleShape).background(if (on) MaterialTheme.colorScheme.primary else androidx.compose.ui.graphics.Color.Transparent).padding(horizontal = 16.dp, vertical = 4.dp)) {
                    Icon(t.icon, null, tint = if (on) MaterialTheme.colorScheme.onPrimary else tokens.textMuted)
                }
                Text(stringResource(t.label), style = MaterialTheme.typography.bodySmall, color = if (on) tokens.text else tokens.textMuted,
                    modifier = if (centre) Modifier.offset(y = (-14).dp) else Modifier)
            }
        }
    }
}
