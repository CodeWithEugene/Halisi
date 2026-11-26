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
import androidx.compose.material.icons.outlined.AccountCircle
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.PieChart
import androidx.compose.material.icons.outlined.ShowChart
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.runtime.remember
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import top.codewitheugene.halisi.ui.theme.Paper
import top.codewitheugene.halisi.ui.theme.Indigo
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

private data class Tab(val route: String, val label: Int, val icon: ImageVector, val outline: ImageVector)
private val TABS = listOf(
    Tab("home", R.string.tab_home, Icons.Filled.Home, Icons.Outlined.Home),
    Tab("markets", R.string.tab_markets, Icons.Filled.ShowChart, Icons.Outlined.ShowChart),
    Tab("mshauri", R.string.tab_mshauri, Icons.Filled.AutoAwesome, Icons.Outlined.AutoAwesome),
    Tab("portfolio", R.string.tab_portfolio, Icons.Filled.PieChart, Icons.Outlined.PieChart),
    Tab("account", R.string.tab_account, Icons.Filled.AccountCircle, Icons.Outlined.AccountCircle),
)

/** Clears the back stack to [route] (used after sign-in, sign-out and "Done" on a receipt). */
fun NavHostController.reset(route: String) = navigate(route) { popUpTo(0) { inclusive = true }; launchSingleTop = true }

/** Opens a tab from anywhere. Home pops back to the one Home entry; other tabs sit directly above Home. */
fun NavHostController.tab(route: String) {
    if (route == "home") { if (!popBackStack("home", inclusive = false)) reset("home"); return }
    if (!popBackStack("home", inclusive = false)) reset("home")
    navigate(route) { launchSingleTop = true }
}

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
                composable("trade/{side}/{t}?usd={usd}&plan={plan}") { TradeAmount(nav, it.arguments!!.getString("side")!!, it.arguments!!.getString("t")!!, it.arguments?.getString("usd"), it.arguments?.getString("plan")) }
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
        if (TABS.any { it.route == current }) TabBar(current!!) { nav.tab(it) }
    }
}

/** Bar shape with a smooth notch at the top centre that cradles the Mshauri disc. */
private class NotchShape(private val notchRadius: Float, private val shoulder: Float) : Shape {
    override fun createOutline(size: Size, layoutDirection: LayoutDirection, density: Density): Outline {
        val cx = size.width / 2; val r = notchRadius; val s = shoulder
        val p = Path().apply {
            moveTo(0f, 0f)
            lineTo(cx - r - s, 0f)
            quadraticTo(cx - r, 0f, cx - r, s)
            arcTo(Rect(cx - r, s - r, cx + r, s + r), 180f, -180f, false)
            quadraticTo(cx + r, 0f, cx + r + s, 0f)
            lineTo(size.width, 0f); lineTo(size.width, size.height); lineTo(0f, size.height); close()
        }
        return Outline.Generic(p)
    }
}

@Composable
private fun TabBar(current: String, onSelect: (String) -> Unit) {
    val disc = 64.dp; val gap = 7.dp; val shoulder = 12.dp
    val d = LocalDensity.current
    val shape = remember(d) { with(d) { NotchShape((disc / 2 + gap).toPx(), shoulder.toPx()) } }
    val bar = Indigo
    Box(Modifier.fillMaxWidth().background(tokens.canvas)) {
        Row(Modifier.fillMaxWidth().background(bar, shape).navigationBarsPadding().height(76.dp), verticalAlignment = Alignment.CenterVertically) {
            TABS.forEach { t ->
                if (t.route == "mshauri") { Spacer(Modifier.weight(1f)); return@forEach }
                val on = t.route == current
                Column(Modifier.weight(1f).fillMaxHeight().selectable(on, role = Role.Tab) { onSelect(t.route) },
                    horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
                    Icon(if (on) t.icon else t.outline, null, tint = if (on) Lime else Paper, modifier = Modifier.size(26.dp))
                    Spacer(Modifier.height(6.dp))
                    Text(stringResource(t.label), style = MaterialTheme.typography.bodySmall, maxLines = 1,
                        fontWeight = if (on) FontWeight.Bold else FontWeight.Medium, color = if (on) Lime else Paper)
                }
            }
        }
        // The raised centre action: centred on the notch, half above the bar.
        val label = stringResource(R.string.tab_mshauri)
        Box(Modifier.align(Alignment.TopCenter).offset(y = shoulder - disc / 2).size(disc).clip(CircleShape).background(Lime)
            .selectable(current == "mshauri", role = Role.Tab) { onSelect("mshauri") }.semantics { contentDescription = label },
            contentAlignment = Alignment.Center) {
            Icon(Icons.Filled.AutoAwesome, null, tint = Ink, modifier = Modifier.size(28.dp))
        }
    }
}
