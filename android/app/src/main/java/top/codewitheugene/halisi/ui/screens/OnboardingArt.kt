// Animated onboarding illustrations (S02 slides, S03, S04, S05), drawn in Compose so they stay crisp and on-brand.
// Each art loops on one 0→1 clock; with animations turned off it shows a single still frame.
package top.codewitheugene.halisi.ui.screens

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Fingerprint
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.graphics.vector.rememberVectorPainter
import androidx.compose.ui.res.imageResource
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import top.codewitheugene.halisi.R
import top.codewitheugene.halisi.ui.theme.Indigo
import top.codewitheugene.halisi.ui.theme.Ink
import top.codewitheugene.halisi.ui.theme.Lime
import top.codewitheugene.halisi.ui.theme.Paper
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

enum class Art(val periodMs: Int, val still: Float) {
    MARKETS(4200, 0.9f), FINGERPRINT(2800, 0.9f), MSHAURI(6000, 0.6f), GLOBE(6000, 0.5f), WALLET(3200, 0.35f)
}

private fun clamp01(x: Float) = x.coerceIn(0f, 1f)
private fun easeOut(x: Float) = 1 - (1 - clamp01(x)).let { it * it * it }
/** Overshoots a little then settles: for things that pop in. */
private fun backOut(x: Float): Float { val c = 1.7f; val p = clamp01(x) - 1; return 1 + (c + 1) * p * p * p + c * p * p }
private fun bounceOut(x0: Float): Float {
    val x = clamp01(x0); val n = 7.5625f; val d = 2.75f
    return when {
        x < 1 / d -> n * x * x
        x < 2 / d -> (x - 1.5f / d).let { n * it * it + 0.75f }
        x < 2.5 / d -> (x - 2.25f / d).let { n * it * it + 0.9375f }
        else -> (x - 2.625f / d).let { n * it * it + 0.984375f }
    }
}

@Composable
fun OnboardingArt(art: Art, modifier: Modifier = Modifier) {
    val still = reducedMotion()
    val clock = rememberInfiniteTransition(art.name)
    val moving by clock.animateFloat(0f, 1f, infiniteRepeatable(tween(art.periodMs, easing = LinearEasing), RepeatMode.Restart), art.name)
    val t = if (still) art.still else moving
    val text = rememberTextMeasurer()
    val fingerprint = rememberVectorPainter(Icons.Filled.Fingerprint)
    val sparkle = rememberVectorPainter(Icons.Filled.AutoAwesome)
    val check = rememberVectorPainter(Icons.Filled.Check)
    val logos = listOf(R.drawable.logo_aapl, R.drawable.logo_spy, R.drawable.logo_qqq).map { ImageBitmap.imageResource(it) }
    Canvas(modifier.fillMaxWidth().height(240.dp).clip(RoundedCornerShape(28.dp)).background(Indigo)) {
        drawCircle(Brush.radialGradient(listOf(Lime.copy(alpha = 0.18f), Color.Transparent), center, size.minDimension * 0.5f), size.minDimension * 0.5f)
        when (art) {
            Art.MARKETS -> markets(t, text, logos[0], check)
            Art.FINGERPRINT -> fingerprint(t, fingerprint, check)
            Art.MSHAURI -> mshauri(t, sparkle, logos)
            Art.GLOBE -> globe(t)
            Art.WALLET -> wallet(t, text, check)
        }
    }
}

private fun DrawScope.icon(p: Painter, c: Offset, s: Float, tint: Color) =
    translate(c.x - s / 2, c.y - s / 2) { with(p) { draw(Size(s, s), colorFilter = ColorFilter.tint(tint)) } }

private fun DrawScope.logo(img: ImageBitmap, c: Offset, r: Float, alpha: Float = 1f) {
    drawCircle(Paper, r + 3.dp.toPx(), c, alpha = alpha)
    val path = Path().apply { addOval(androidx.compose.ui.geometry.Rect(c, r)) }
    clipPath(path) {
        drawImage(img, IntOffset.Zero, IntSize(img.width, img.height), IntOffset((c.x - r).toInt(), (c.y - r).toInt()), IntSize((2 * r).toInt(), (2 * r).toInt()), alpha = alpha)
    }
}

private fun DrawScope.pill(text: TextMeasurer, label: String, at: Offset, bg: Color, fg: Color, alpha: Float, dot: Color? = null) {
    val layout = text.measure(label, TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Bold, color = fg))
    val padX = 10.dp.toPx(); val dotW = if (dot != null) 12.dp.toPx() else 0f
    val w = layout.size.width + padX * 2 + dotW; val h = layout.size.height + 10.dp.toPx()
    val tl = Offset(at.x - w / 2, at.y - h / 2)
    drawRoundRect(bg, tl, Size(w, h), CornerRadius(h / 2), alpha = alpha)
    if (dot != null) drawCircle(dot, 4.dp.toPx(), Offset(tl.x + padX + 3.dp.toPx(), at.y), alpha = alpha)
    drawText(layout, topLeft = Offset(tl.x + padX + dotW, at.y - layout.size.height / 2), alpha = alpha)
}

/** S02 slide 1: a price chart draws itself, three listings report their prices, the Real-Price stamp lands. */
private fun DrawScope.markets(t: Float, text: TextMeasurer, apple: ImageBitmap, check: Painter) {
    val w = size.width; val h = size.height
    val card = Size(w * 0.56f, h * 0.78f); val tl = Offset(w * 0.08f, h * 0.11f)
    drawRoundRect(Paper.copy(alpha = 0.08f), tl, card, CornerRadius(20.dp.toPx()))
    drawRoundRect(Paper.copy(alpha = 0.22f), tl, card, CornerRadius(20.dp.toPx()), style = Stroke(1.dp.toPx()))
    logo(apple, Offset(tl.x + 26.dp.toPx(), tl.y + 26.dp.toPx()), 14.dp.toPx())
    drawText(text.measure("AAPL", TextStyle(fontSize = 13.sp, fontWeight = FontWeight.ExtraBold, color = Paper)), topLeft = Offset(tl.x + 48.dp.toPx(), tl.y + 17.dp.toPx()))
    val ys = listOf(0.70f, 0.62f, 0.66f, 0.50f, 0.55f, 0.40f, 0.44f, 0.30f, 0.22f)
    val pts = ys.mapIndexed { i, y -> Offset(tl.x + card.width * (0.08f + 0.84f * i / (ys.size - 1)), tl.y + card.height * y) }
    val p = easeOut(t / 0.55f) * (pts.size - 1)
    val n = p.toInt(); val f = p - n
    val tip = if (n >= pts.size - 1) pts.last() else pts[n] + (pts[n + 1] - pts[n]) * f
    val line = Path().apply { moveTo(pts[0].x, pts[0].y); for (i in 1..n) lineTo(pts[i].x, pts[i].y); lineTo(tip.x, tip.y) }
    val area = Path().apply { addPath(line); lineTo(tip.x, tl.y + card.height * 0.86f); lineTo(pts[0].x, tl.y + card.height * 0.86f); close() }
    drawPath(area, Brush.verticalGradient(listOf(Lime.copy(alpha = 0.35f), Color.Transparent), tl.y + card.height * 0.2f, tl.y + card.height * 0.86f))
    drawPath(line, Lime, style = Stroke(3.dp.toPx(), cap = StrokeCap.Round, join = androidx.compose.ui.graphics.StrokeJoin.Round))
    val pulse = (t * 3) % 1f
    drawCircle(Lime, 6.dp.toPx() + 14.dp.toPx() * pulse, tip, alpha = 0.5f * (1 - pulse))
    drawCircle(Lime, 5.dp.toPx(), tip)
    val prices = listOf(Triple("$340.12", Color(0xFF00C805), 0.25f), Triple("$340.55", Color(0xFF0052FF), 0.35f), Triple("$340.31", Color(0xFF9945FF), 0.45f))
    prices.forEachIndexed { i, (label, dot, start) ->
        val a = easeOut((t - start) / 0.12f)
        val bob = sin((t * 2 * PI + i).toFloat()) * 3.dp.toPx()
        pill(text, label, Offset(w * 0.80f + (1 - a) * 24.dp.toPx(), h * (0.24f + 0.16f * i) + bob), Paper, Ink, a, dot)
    }
    val s = backOut((t - 0.62f) / 0.14f)
    if (s > 0f) {
        val c = Offset(w * 0.80f, h * 0.80f)
        val label = text.measure("Real price", TextStyle(fontSize = 13.sp, fontWeight = FontWeight.ExtraBold, color = Ink))
        val bw = (label.size.width + 44.dp.toPx()) * s; val bh = 34.dp.toPx() * s
        drawRoundRect(Lime, Offset(c.x - bw / 2, c.y - bh / 2), Size(bw, bh), CornerRadius(bh / 2))
        if (s > 0.9f) {
            icon(check, Offset(c.x - bw / 2 + 17.dp.toPx(), c.y), 16.dp.toPx(), Ink)
            drawText(label, topLeft = Offset(c.x - bw / 2 + 30.dp.toPx(), c.y - label.size.height / 2))
        }
    }
}

/** S02 slide 2 and S04: a scan line sweeps the fingerprint, it lights up lime, then a check pops. */
private fun DrawScope.fingerprint(t: Float, fp: Painter, check: Painter) {
    val c = center; val r = 62.dp.toPx()
    for (i in 0..2) {
        val k = (t + i / 3f) % 1f
        drawCircle(Paper, r + k * 70.dp.toPx(), c, alpha = 0.25f * (1 - k), style = Stroke(1.5.dp.toPx()))
    }
    drawCircle(Paper.copy(alpha = 0.10f), r, c)
    drawCircle(Paper.copy(alpha = 0.25f), r, c, style = Stroke(1.dp.toPx()))
    val s = 84.dp.toPx()
    icon(fp, c, s, Paper.copy(alpha = 0.55f))
    val scan = easeOut(t / 0.65f)
    val top = c.y - s / 2; val y = top + s * scan
    clipRect(top = top, bottom = y) { icon(fp, c, s, Lime) }
    if (t < 0.7f) {
        drawLine(Brush.horizontalGradient(listOf(Color.Transparent, Lime, Color.Transparent), c.x - s * 0.7f, c.x + s * 0.7f),
            Offset(c.x - s * 0.7f, y), Offset(c.x + s * 0.7f, y), 3.dp.toPx(), StrokeCap.Round)
    }
    val pop = backOut((t - 0.68f) / 0.15f)
    if (pop > 0f) {
        val cc = Offset(c.x + r * 0.72f, c.y + r * 0.72f); val cr = 18.dp.toPx() * pop
        drawCircle(Lime, cr, cc); drawCircle(Indigo, cr, cc, style = Stroke(3.dp.toPx()))
        icon(check, cc, 22.dp.toPx() * pop, Ink)
    }
}

/** S02 slide 3: the plan's allocation ring fills while three suggested stocks orbit Mshauri. */
private fun DrawScope.mshauri(t: Float, sparkle: Painter, logos: List<ImageBitmap>) {
    val c = center; val r = 58.dp.toPx(); val sw = 14.dp.toPx()
    drawCircle(Paper.copy(alpha = 0.10f), r, c, style = Stroke(sw))
    val fill = easeOut(t / 0.35f)
    var start = -90f
    listOf(0.60f to Lime, 0.25f to Paper, 0.15f to Paper.copy(alpha = 0.45f)).forEach { (share, color) ->
        val sweep = 360f * share * fill
        drawArc(color, start + 2f, (sweep - 4f).coerceAtLeast(0f), false, Offset(c.x - r, c.y - r), Size(2 * r, 2 * r), style = Stroke(sw, cap = StrokeCap.Round))
        start += 360f * share * fill
    }
    val breathe = 1f + 0.08f * sin((t * 4 * PI).toFloat())
    drawCircle(Lime, 26.dp.toPx() * breathe, c)
    icon(sparkle, c, 28.dp.toPx(), Ink)
    val orbit = min(size.width, size.height) * 0.40f
    drawCircle(Paper.copy(alpha = 0.18f), orbit, c, style = Stroke(1.dp.toPx(), pathEffect = androidx.compose.ui.graphics.PathEffect.dashPathEffect(floatArrayOf(6f, 8f))))
    logos.forEachIndexed { i, img ->
        val a = (t * 120f + i * 120f - 90f) * (PI / 180f).toFloat()
        logo(img, Offset(c.x + cos(a) * orbit * 1.25f, c.y + sin(a) * orbit), 15.dp.toPx())
    }
}

/** S03: the globe turns and a pin drops on the person's country. */
private fun DrawScope.globe(t: Float) {
    val c = center; val r = 78.dp.toPx()
    drawCircle(Paper.copy(alpha = 0.08f), r, c)
    val line = Stroke(1.2.dp.toPx())
    for (k in 0 until 6) {
        val phase = ((k / 6f + t * 0.5f) % 1f) * PI.toFloat()
        val half = abs(cos(phase)) * r
        val front = sin(phase) > 0f
        drawOval(Paper, Offset(c.x - half, c.y - r), Size(2 * half, 2 * r), alpha = if (front) 0.35f else 0.12f, style = line)
    }
    listOf(-0.5f, 0f, 0.5f).forEach { lat ->
        val y = c.y + lat * r; val half = r * kotlin.math.sqrt(1 - lat * lat)
        drawOval(Paper, Offset(c.x - half, y - half * 0.12f), Size(2 * half, half * 0.24f), alpha = 0.25f, style = line)
    }
    drawCircle(Paper.copy(alpha = 0.4f), r, c, style = Stroke(1.5.dp.toPx()))
    val ground = Offset(c.x + r * 0.18f, c.y + r * 0.12f)
    val pulse = clamp01((t - 0.3f) / 0.7f)
    if (pulse > 0f) for (i in 0..1) {
        val k = (pulse * 2 + i * 0.5f) % 1f
        drawOval(Lime, Offset(ground.x - 26.dp.toPx() * k, ground.y - 8.dp.toPx() * k), Size(52.dp.toPx() * k, 16.dp.toPx() * k), alpha = 0.6f * (1 - k), style = Stroke(2.dp.toPx()))
    }
    val drop = bounceOut(t / 0.3f)
    val tip = Offset(ground.x, ground.y - (1 - drop) * 110.dp.toPx())
    val pr = 14.dp.toPx(); val head = Offset(tip.x, tip.y - pr * 2.2f)
    val pin = Path().apply {
        moveTo(tip.x, tip.y)
        cubicTo(tip.x - pr * 0.6f, tip.y - pr, head.x - pr, head.y + pr * 0.6f, head.x - pr, head.y)
        arcTo(androidx.compose.ui.geometry.Rect(head, pr), 180f, 180f, false)
        cubicTo(head.x + pr, head.y + pr * 0.6f, tip.x + pr * 0.6f, tip.y - pr, tip.x, tip.y)
        close()
    }
    drawPath(pin, Lime)
    drawCircle(Ink, pr * 0.42f, head)
}

/** S05: coins drop into the new wallet and the ready stamp pulses. */
private fun DrawScope.wallet(t: Float, text: TextMeasurer, check: Painter) {
    val w = size.width; val h = size.height
    val body = Size(w * 0.42f, h * 0.42f); val tl = Offset((w - body.width) / 2, h * 0.44f)
    for (i in 0..2) {
        val k = ((t - i * 0.22f) % 1f + 1f) % 1f
        val fall = easeOut(k / 0.45f)
        val y = h * 0.02f + (tl.y + 6.dp.toPx() - h * 0.02f) * fall
        val x = w / 2 + (i - 1) * 26.dp.toPx()
        val a = if (k < 0.45f) 1f else clamp01(1 - (k - 0.45f) / 0.1f)
        if (a > 0f) {
            drawCircle(Lime, 15.dp.toPx(), Offset(x, y), alpha = a)
            drawCircle(Ink, 15.dp.toPx(), Offset(x, y), alpha = a * 0.25f, style = Stroke(2.dp.toPx()))
            val d = text.measure("$", TextStyle(fontSize = 15.sp, fontWeight = FontWeight.ExtraBold, color = Ink))
            drawText(d, topLeft = Offset(x - d.size.width / 2, y - d.size.height / 2), alpha = a)
        }
    }
    drawRoundRect(Paper, tl, body, CornerRadius(18.dp.toPx()), alpha = 0.95f)
    drawRoundRect(Lime, Offset(tl.x, tl.y), Size(body.width, 14.dp.toPx()), CornerRadius(7.dp.toPx()))
    val clasp = Size(body.width * 0.34f, body.height * 0.30f)
    drawRoundRect(Indigo.copy(alpha = 0.15f), Offset(tl.x + body.width - clasp.width, tl.y + body.height * 0.40f), clasp, CornerRadius(10.dp.toPx()))
    drawCircle(Indigo, 5.dp.toPx(), Offset(tl.x + body.width - clasp.width * 0.45f, tl.y + body.height * 0.40f + clasp.height / 2))
    val beat = 1f + 0.10f * clamp01(1 - abs((t % 0.5f) - 0.1f) / 0.1f)
    val sc = Offset(tl.x + body.width + 4.dp.toPx(), tl.y - 4.dp.toPx())
    drawCircle(Lime, 20.dp.toPx() * beat, sc); drawCircle(Indigo, 20.dp.toPx() * beat, sc, style = Stroke(3.dp.toPx()))
    icon(check, sc, 24.dp.toPx() * beat, Ink)
}
