// Data widgets: stock rows, the Real-Price badge and table, charts, progress, QR, banners and states.
package top.codewitheugene.halisi.ui.components

import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.ErrorOutline
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.PauseCircle
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.google.zxing.BarcodeFormat
import com.google.zxing.qrcode.QRCodeWriter
import top.codewitheugene.halisi.R
import top.codewitheugene.halisi.data.ApiException
import top.codewitheugene.halisi.data.RealHalisiData
import top.codewitheugene.halisi.data.Stock
import top.codewitheugene.halisi.lib.Badge
import top.codewitheugene.halisi.lib.Format
import top.codewitheugene.halisi.lib.PriceCheck
import top.codewitheugene.halisi.lib.Why
import top.codewitheugene.halisi.ui.theme.Indigo
import top.codewitheugene.halisi.ui.theme.Ink
import top.codewitheugene.halisi.ui.theme.Lime
import top.codewitheugene.halisi.ui.theme.Paper
import top.codewitheugene.halisi.ui.theme.TNUM
import top.codewitheugene.halisi.ui.theme.tokens

/** Sign + arrow + colour, never colour alone. Announced with a direction word. */
@Composable
fun ChangeText(pct: Double, onBand: Boolean = false) {
    val up = pct >= 0
    val color = when { onBand -> if (up) Lime else Paper; up -> tokens.gain; else -> tokens.loss }
    val word = stringResource(if (up) R.string.a11y_up else R.string.a11y_down)
    Text((if (up) "▲ " else "▼ ") + Format.pct(pct), color = color, style = MaterialTheme.typography.labelMedium.copy(fontFeatureSettings = TNUM),
        modifier = Modifier.semantics { contentDescription = "$word ${Format.pctPlain(pct)}" })
}

@Composable
fun RealPriceBadge(badge: Badge) {
    val (icon, label, fg, bg) = when (badge) {
        Badge.REAL -> Quad(Icons.Filled.CheckCircle, R.string.badge_real, Ink, Lime)
        Badge.CHECK -> Quad(Icons.Filled.Warning, R.string.badge_check, tokens.warn, tokens.surface)
        Badge.DIFFER -> Quad(Icons.Filled.ErrorOutline, R.string.badge_differ, tokens.loss, tokens.surface)
        Badge.CLOSED -> Quad(Icons.Filled.PauseCircle, R.string.badge_closed, tokens.textMuted, tokens.surface)
    }
    Row(Modifier.clip(RoundedCornerShape(12.dp)).background(bg).padding(horizontal = 8.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        Icon(icon, null, tint = fg, modifier = Modifier.size(14.dp))
        Spacer(Modifier.width(4.dp))
        Text(stringResource(label), color = fg, style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.SemiBold)
    }
}
private data class Quad<A, B, C, D>(val a: A, val b: B, val c: C, val d: D)

@Composable
fun StockRow(stock: Stock, onClick: () -> Unit, trailing: String? = null) {
    Row(Modifier.fillMaxWidth().heightIn(min = 64.dp).clip(RoundedCornerShape(12.dp)).clickable(role = Role.Button, onClick = onClick).padding(vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically) {
        TickerDisc(stock.ticker)
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(stock.name, style = MaterialTheme.typography.titleMedium, color = tokens.text, maxLines = 1)
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(stock.ticker, style = MaterialTheme.typography.bodySmall, color = tokens.textMuted)
                Spacer(Modifier.width(8.dp)); RealPriceBadge(stock.check.badge)
            }
        }
        Column(horizontalAlignment = Alignment.End) {
            Text(trailing ?: Format.price(stock.price), style = MaterialTheme.typography.titleMedium.copy(fontFeatureSettings = TNUM), color = tokens.text)
            ChangeText(stock.changePct)
        }
    }
}

@Composable
fun whyText(why: Why) = stringResource(when (why) {
    Why.CHEAPEST_FAIR -> R.string.why_cheapest; Why.HIGHEST_FAIR -> R.string.why_highest; Why.CLOSEST -> R.string.why_closest
    Why.OUTLIER -> R.string.why_outlier; Why.PRICIER -> R.string.why_pricier; Why.CHEAPER -> R.string.why_cheaper
})

@Composable
fun ListingTable(check: PriceCheck, reason: String = "") {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        check.rows.forEach { r ->
            Row(verticalAlignment = Alignment.Top) {
                Box(Modifier.size(24.dp).clip(CircleShape).background(if (r.chosen) Lime else tokens.line), contentAlignment = Alignment.Center) {
                    if (r.chosen) Icon(Icons.Filled.Check, stringResource(R.string.a11y_chosen), tint = Ink, modifier = Modifier.size(16.dp))
                }
                Spacer(Modifier.width(10.dp))
                Column(Modifier.weight(1f)) {
                    Text("${r.listing.chain.label} · ${r.listing.symbol}", style = MaterialTheme.typography.labelMedium, color = tokens.text)
                    Text(if (r.chosen && reason.isNotBlank()) reason else whyText(r.why), style = MaterialTheme.typography.bodySmall, color = tokens.textMuted)
                }
                Column(horizontalAlignment = Alignment.End) {
                    Text(Format.price(r.listing.price), style = MaterialTheme.typography.labelMedium.copy(fontFeatureSettings = TNUM), color = tokens.text)
                    Text(Format.pct(r.deviationPct), style = MaterialTheme.typography.bodySmall.copy(fontFeatureSettings = TNUM),
                        color = if (kotlin.math.abs(r.deviationPct) > 1) tokens.loss else tokens.textMuted)
                }
            }
        }
    }
}

/** Indigo line on canvas, no fill (Lime on dark). With a text summary for screen readers. */
@Composable
fun LineChart(points: List<Double>, summary: String, modifier: Modifier = Modifier) {
    val color = if (tokens.dark) Lime else Indigo
    Canvas(modifier.fillMaxWidth().height(180.dp).clearAndSetSemantics { contentDescription = summary }) {
        if (points.size < 2) return@Canvas
        val min = points.min(); val span = (points.max() - min).takeIf { it > 0 } ?: 1.0
        val path = Path()
        points.forEachIndexed { i, p ->
            val x = size.width * i / (points.size - 1)
            val y = (size.height * (1 - (p - min) / span)).toFloat()
            if (i == 0) path.moveTo(x, y) else path.lineTo(x, y)
        }
        drawPath(path, color, style = Stroke(width = 2.dp.toPx()))
    }
}

/** Flat segments with a legend below. */
@Composable
fun AllocationBar(parts: List<Pair<String, Int>>) {
    val palette = listOf(Indigo, Lime, tokens.textMuted, tokens.controlBorder, tokens.line)
    Row(Modifier.fillMaxWidth().height(14.dp).clip(RoundedCornerShape(7.dp))) {
        parts.forEachIndexed { i, (_, pct) -> Box(Modifier.weight(pct.toFloat().coerceAtLeast(0.5f)).height(14.dp).background(palette[i % palette.size])) }
    }
    Row(Modifier.horizontalScroll(rememberScrollState()).padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        parts.forEachIndexed { i, (label, pct) ->
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(10.dp).clip(CircleShape).background(palette[i % palette.size]))
                Spacer(Modifier.width(4.dp))
                Text("$label $pct%", style = MaterialTheme.typography.bodySmall, color = tokens.text)
            }
        }
    }
}

@Composable
fun ProgressSteps(steps: List<String>, done: Int) {
    Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
        steps.forEachIndexed { i, s ->
            val complete = i < done
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(28.dp).clip(CircleShape).background(if (complete) Lime else tokens.surface), contentAlignment = Alignment.Center) {
                    if (complete) Icon(Icons.Filled.Check, null, tint = Ink, modifier = Modifier.size(18.dp))
                    else Text("${i + 1}", style = MaterialTheme.typography.labelMedium, color = tokens.textMuted)
                }
                Spacer(Modifier.width(12.dp))
                Text(s, style = MaterialTheme.typography.titleMedium, color = if (complete) tokens.text else tokens.textMuted)
            }
        }
    }
}

@Composable
fun QrCode(text: String, modifier: Modifier = Modifier) {
    val matrix = QRCodeWriter().encode(text, BarcodeFormat.QR_CODE, 0, 0)
    Canvas(modifier.aspectRatio(1f).background(Paper).padding(12.dp)) {
        val cell = size.width / matrix.width
        for (x in 0 until matrix.width) for (y in 0 until matrix.height)
            if (matrix[x, y]) drawRect(Ink, Offset(x * cell, y * cell), Size(cell + 0.5f, cell + 0.5f))
    }
}

/** Single-choice pill row, used for 1D/1W/1M/1Y, networks and modes. */
@Composable
fun <T> Segmented(options: List<Pair<T, String>>, selected: T, onSelect: (T) -> Unit) {
    Row(Modifier.fillMaxWidth().clip(Pill).background(tokens.surface).padding(4.dp)) {
        options.forEach { (v, label) ->
            val on = v == selected
            Box(Modifier.weight(1f).heightIn(min = 44.dp).clip(Pill).background(if (on) MaterialTheme.colorScheme.primary else Color.Transparent)
                .selectable(on, role = Role.Tab) { onSelect(v) }, contentAlignment = Alignment.Center) {
                Text(label, style = MaterialTheme.typography.labelMedium, color = if (on) MaterialTheme.colorScheme.onPrimary else tokens.text)
            }
        }
    }
}

@Composable
fun <T> FilterChips(options: List<Pair<T, String>>, selected: T, onSelect: (T) -> Unit) {
    Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        options.forEach { (v, label) ->
            val on = v == selected
            Text(label, style = MaterialTheme.typography.labelMedium, color = if (on) MaterialTheme.colorScheme.onPrimary else tokens.text,
                modifier = Modifier.clip(RoundedCornerShape(12.dp)).background(if (on) MaterialTheme.colorScheme.primary else tokens.surface)
                    .selectable(on, role = Role.Tab) { onSelect(v) }.heightIn(min = 40.dp).padding(horizontal = 14.dp, vertical = 10.dp))
        }
    }
}

enum class BannerKind { INFO, WARN, ERROR, OFFLINE }

@Composable
fun Banner(kind: BannerKind, text: String, action: String? = null, onAction: () -> Unit = {}) {
    val (icon, color) = when (kind) {
        BannerKind.INFO -> Icons.Filled.Info to tokens.text
        BannerKind.WARN -> Icons.Filled.Warning to tokens.warn
        BannerKind.ERROR -> Icons.Filled.ErrorOutline to tokens.loss
        BannerKind.OFFLINE -> Icons.Filled.CloudOff to tokens.text
    }
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(tokens.surface).padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
        Icon(icon, null, tint = color, modifier = Modifier.size(20.dp))
        Spacer(Modifier.width(10.dp))
        Text(text, style = MaterialTheme.typography.bodyMedium, color = tokens.text, modifier = Modifier.weight(1f))
        if (action != null) LinkButton(action, onClick = onAction)
    }
}

/** Shows the server's message and its request id so support can find the log line. */
@Composable
fun ErrorState(error: ApiException, onRetry: (() -> Unit)?) {
    Column(Modifier.fillMaxWidth().padding(vertical = 32.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Icon(if (error.code == "offline") Icons.Filled.CloudOff else Icons.Filled.ErrorOutline, null, tint = tokens.loss, modifier = Modifier.size(40.dp))
        Text(errorMessage(error), style = MaterialTheme.typography.titleMedium, color = tokens.text, textAlign = TextAlign.Center)
        error.requestId?.let { Text(stringResource(R.string.error_code, it), style = MaterialTheme.typography.bodySmall, color = tokens.textMuted, textAlign = TextAlign.Center) }
        if (onRetry != null) SecondaryButton(stringResource(R.string.retry), onRetry, Modifier.width(200.dp))
    }
}

@Composable
fun EmptyState(text: String, action: String? = null, onAction: () -> Unit = {}) {
    Column(Modifier.fillMaxWidth().padding(vertical = 24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(text, style = MaterialTheme.typography.bodyLarge, color = tokens.textMuted, textAlign = TextAlign.Center)
        if (action != null) SecondaryButton(action, onClick = onAction)
    }
}

/** Loading skeleton: flat blocks with a gentle opacity pulse. */
@Composable
fun Skeleton(rows: Int = 5) {
    val a by rememberInfiniteTransition(label = "sk").animateFloat(0.5f, 1f, infiniteRepeatable(tween(700), RepeatMode.Reverse), label = "a")
    val busy = stringResource(R.string.loading)
    Column(Modifier.fillMaxWidth().alpha(a).semantics { contentDescription = busy }, verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Box(Modifier.fillMaxWidth(0.5f).height(28.dp).clip(RoundedCornerShape(8.dp)).background(tokens.surface))
        repeat(rows) { Box(Modifier.fillMaxWidth().height(56.dp).clip(RoundedCornerShape(12.dp)).background(tokens.surface)) }
    }
}

/** The server's message, or our own words when the person is browsing without a wallet. */
@Composable
fun errorMessage(e: ApiException) = if (e.code == RealHalisiData.WALLET_NEEDED) stringResource(R.string.wallet_needed) else e.message

@Composable
fun LimeStamp(text: String) {
    Row(Modifier.clip(Pill).background(Lime).padding(horizontal = 14.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        Icon(Icons.Filled.CheckCircle, null, tint = Ink, modifier = Modifier.size(18.dp))
        Spacer(Modifier.width(6.dp))
        Text(text, color = Ink, style = MaterialTheme.typography.labelMedium)
    }
}

@Composable
fun IconLine(icon: ImageVector, text: String) = Row(verticalAlignment = Alignment.CenterVertically) {
    Icon(icon, null, tint = tokens.text, modifier = Modifier.size(20.dp)); Spacer(Modifier.width(10.dp))
    Text(text, style = MaterialTheme.typography.bodyMedium, color = tokens.text)
}
