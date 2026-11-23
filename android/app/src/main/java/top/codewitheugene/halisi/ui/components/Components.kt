// The UI kit from UI/README.md §5: flat colour, sheet over band, pill buttons, 48 dp targets.
package top.codewitheugene.halisi.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.layout
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import top.codewitheugene.halisi.R
import top.codewitheugene.halisi.data.Mode
import top.codewitheugene.halisi.ui.theme.Indigo
import top.codewitheugene.halisi.ui.theme.Ink
import top.codewitheugene.halisi.ui.theme.Lime
import top.codewitheugene.halisi.ui.theme.Paper
import top.codewitheugene.halisi.ui.theme.tokens

val Pill = RoundedCornerShape(999.dp)
val Card20 = RoundedCornerShape(20.dp)
val Gutter = 16.dp

/** Light status-bar icons over Indigo/Ink, dark ones over a white canvas. */
@Composable
fun SystemBars(lightIcons: Boolean) {
    val view = androidx.compose.ui.platform.LocalView.current
    val activity = androidx.activity.compose.LocalActivity.current ?: return
    androidx.compose.runtime.SideEffect {
        androidx.core.view.WindowCompat.getInsetsController(activity.window, view).isAppearanceLightStatusBars = !lightIcons
    }
}

/** Indigo band with a canvas sheet overlapping it by 40 dp (sheet over band). */
@Composable
fun BandScreen(
    bandHeight: Dp = 120.dp,
    band: @Composable ColumnScope.() -> Unit,
    content: LazyListScope.() -> Unit,
) {
    SystemBars(lightIcons = true)
    LazyColumn(Modifier.fillMaxSize().background(tokens.canvas)) {
        item {
            Column(
                Modifier.fillMaxWidth().background(Indigo).statusBarsPadding().heightIn(min = bandHeight)
                    .padding(start = Gutter, end = Gutter, top = 12.dp, bottom = 36.dp),
                content = band,
            )
        }
        item {
            // Zero layout height: the rounded sheet edge is drawn over the band's bottom, only as tall as its corners.
            Box(Modifier.fillMaxWidth().layout { m, c -> val p = m.measure(c); layout(p.width, 0) { p.place(0, -p.height) } }.height(24.dp)
                .clip(RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp)).background(tokens.canvas))
        }
        content()
    }
}

/** A plain screen with a top bar: used inside flows (trade, fund) and sub-pages. */
@Composable
fun FlowScreen(
    title: String,
    onBack: (() -> Unit)?,
    mode: Mode? = null,
    close: Boolean = false,
    actions: @Composable RowScope.() -> Unit = {},
    bottom: (@Composable ColumnScope.() -> Unit)? = null,
    content: LazyListScope.() -> Unit,
) {
    SystemBars(lightIcons = tokens.dark)
    Column(Modifier.fillMaxSize().background(tokens.canvas)) {
        AppBar(title, onBack, mode, close, actions)
        LazyColumn(Modifier.weight(1f).fillMaxWidth(), contentPadding = PaddingValues(horizontal = Gutter, vertical = 8.dp), content = content)
        if (bottom != null) Column(Modifier.fillMaxWidth().padding(Gutter), verticalArrangement = Arrangement.spacedBy(8.dp), content = bottom)
    }
}

@Composable
fun AppBar(title: String, onBack: (() -> Unit)?, mode: Mode? = null, close: Boolean = false, actions: @Composable RowScope.() -> Unit = {}) {
    Row(Modifier.fillMaxWidth().statusBarsPadding().height(64.dp).padding(horizontal = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        if (onBack != null) IconButton(onClick = onBack) {
            Icon(if (close) Icons.Filled.Close else Icons.AutoMirrored.Filled.ArrowBack,
                stringResource(if (close) R.string.a11y_close else R.string.a11y_back), tint = tokens.text)
        } else Spacer(Modifier.width(12.dp))
        Text(title, style = MaterialTheme.typography.titleLarge, color = tokens.text, maxLines = 1,
            modifier = Modifier.weight(1f).semantics { heading() })
        if (mode != null) ModeChip(mode, onBand = false)
        actions()
        Spacer(Modifier.width(8.dp))
    }
}

/** Demo (warn), Paper or Live (lime). Always visible on money screens. */
@Composable
fun ModeChip(mode: Mode, onBand: Boolean) {
    val (bg, fg, label) = when (mode) {
        Mode.LIVE -> Triple(Lime, Ink, R.string.mode_live)
        Mode.PAPER -> Triple(if (onBand) Paper else tokens.surface, Ink.takeIf { onBand } ?: tokens.text, R.string.mode_paper)
        Mode.DEMO -> Triple(if (onBand) Paper else tokens.surface, if (onBand) Color(0xFFB45309) else tokens.warn, R.string.mode_demo)
    }
    Text(stringResource(label), color = fg, style = MaterialTheme.typography.labelMedium,
        modifier = Modifier.clip(Pill).background(bg).padding(horizontal = 12.dp, vertical = 6.dp))
}

@Composable
fun PrimaryButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true, onIndigo: Boolean = false, icon: ImageVector? = null) {
    val bg = if (onIndigo) Lime else MaterialTheme.colorScheme.primary
    val fg = if (onIndigo) Ink else MaterialTheme.colorScheme.onPrimary
    Button(onClick, modifier.fillMaxWidth().heightIn(min = 56.dp), enabled = enabled, shape = Pill,
        colors = ButtonDefaults.buttonColors(containerColor = bg, contentColor = fg, disabledContainerColor = tokens.line, disabledContentColor = tokens.textMuted)) {
        if (icon != null) { Icon(icon, null); Spacer(Modifier.width(8.dp)) }
        Text(text, style = MaterialTheme.typography.labelLarge)
    }
}

@Composable
fun SecondaryButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true, onIndigo: Boolean = false) {
    val fg = if (onIndigo) Paper else tokens.text
    OutlinedButton(onClick, modifier.fillMaxWidth().heightIn(min = 56.dp), enabled = enabled, shape = Pill,
        border = BorderStroke(1.dp, if (onIndigo) Paper else tokens.controlBorder),
        colors = ButtonDefaults.outlinedButtonColors(contentColor = fg)) {
        Text(text, style = MaterialTheme.typography.labelLarge)
    }
}

@Composable
fun LinkButton(text: String, color: Color = tokens.link, onClick: () -> Unit) =
    TextButton(onClick, Modifier.heightIn(min = 48.dp)) { Text(text, color = color, style = MaterialTheme.typography.labelLarge) }

@Composable
fun SectionTitle(text: String, action: String? = null, onAction: () -> Unit = {}) {
    Row(Modifier.fillMaxWidth().padding(top = 16.dp, bottom = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(text, style = MaterialTheme.typography.titleLarge, color = tokens.text, modifier = Modifier.weight(1f).semantics { heading() })
        if (action != null) LinkButton(action, onClick = onAction)
    }
}

@Composable
fun Surface20(onClick: (() -> Unit)? = null, modifier: Modifier = Modifier, color: Color = tokens.surface, content: @Composable ColumnScope.() -> Unit) {
    Column(
        modifier.fillMaxWidth().clip(Card20).background(color)
            .then(if (onClick != null) Modifier.clickable(role = Role.Button, onClick = onClick) else Modifier)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp), content = content,
    )
}

/** Round 56 dp disc + label (Home quick actions). */
@Composable
fun QuickAction(icon: ImageVector, label: String, onClick: () -> Unit, lime: Boolean = false) {
    Column(Modifier.clip(Card20).clickable(role = Role.Button, onClick = onClick).padding(4.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Box(Modifier.size(56.dp).clip(CircleShape).background(if (lime) Lime else Paper.copy(alpha = 0.14f)), contentAlignment = Alignment.Center) {
            Icon(icon, null, tint = if (lime) Ink else Paper)
        }
        Spacer(Modifier.height(6.dp))
        Text(label, color = Paper, style = MaterialTheme.typography.bodySmall, textAlign = TextAlign.Center)
    }
}

/** Initial disc standing in for a company logo (no third-party logos bundled). */
/** Company logos as trading apps show them (licenses/IMAGES.md); tickers without one fall back to initials. */
private val LOGOS = mapOf(
    "SPY" to R.drawable.logo_spy,
    "AAPL" to R.drawable.logo_aapl,
    "NVDA" to R.drawable.logo_nvda,
    "TSLA" to R.drawable.logo_tsla,
    "QQQ" to R.drawable.logo_qqq,
    "MSFT" to R.drawable.logo_msft,
    "AMZN" to R.drawable.logo_amzn,
    "GOOGL" to R.drawable.logo_googl,
    "META" to R.drawable.logo_meta,
    "COIN" to R.drawable.logo_coin,
    "PLTR" to R.drawable.logo_pltr,
    "MU" to R.drawable.logo_mu,
    "SNDK" to R.drawable.logo_sndk,
    "MSTR" to R.drawable.logo_mstr,
    "GME" to R.drawable.logo_gme,
    "CRCL" to R.drawable.logo_crcl,
    "SPCX" to R.drawable.logo_spcx,
)

@Composable
fun TickerDisc(ticker: String, size: Dp = 44.dp) {
    val logo = LOGOS[ticker]
    if (logo != null) {
        androidx.compose.foundation.Image(androidx.compose.ui.res.painterResource(logo), null,
            Modifier.size(size).clip(CircleShape).border(1.dp, tokens.line, CircleShape))
        return
    }
    Box(Modifier.size(size).clip(CircleShape).background(tokens.surface).border(1.dp, tokens.line, CircleShape), contentAlignment = Alignment.Center) {
        Text(ticker.take(2), style = MaterialTheme.typography.labelMedium, color = tokens.text, fontWeight = FontWeight.ExtraBold)
    }
}

@Composable
fun Divider() = Box(Modifier.fillMaxWidth().height(1.dp).background(tokens.line))
