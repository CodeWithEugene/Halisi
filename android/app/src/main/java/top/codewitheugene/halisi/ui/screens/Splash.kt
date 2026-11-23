// S01 Splash: the logo story from branding/brand-guide.md §4, in flat colour on springs.
// Tile springs in → pillars rise out of step (prices disagree) → lime proof mark drops → pillars lock level (the real price).
package top.codewitheugene.halisi.ui.screens

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import top.codewitheugene.halisi.LocalApp
import top.codewitheugene.halisi.R
import top.codewitheugene.halisi.ui.components.SystemBars
import top.codewitheugene.halisi.ui.reset
import top.codewitheugene.halisi.ui.theme.Indigo
import top.codewitheugene.halisi.ui.theme.Ink
import top.codewitheugene.halisi.ui.theme.Lime
import top.codewitheugene.halisi.ui.theme.Paper

private const val STORY_MS = 2900L

private class Story(start: Float) {
    val tile = Animatable(start)      // scale-in and tilt
    val left = Animatable(start)      // pillar heights (1 = level)
    val right = Animatable(start)
    val proof = Animatable(start)     // 0 = above the tile, 1 = locked in place
    val ring = Animatable(0f)        // lock pulse, 0..1
    val word = Animatable(start)      // wordmark rise
    val exit = Animatable(0f)         // hand-off to the next screen
}

private suspend fun Story.play() = coroutineScope {
    val bouncy = spring<Float>(dampingRatio = 0.55f, stiffness = Spring.StiffnessLow)
    val firm = spring<Float>(dampingRatio = 0.7f, stiffness = Spring.StiffnessMediumLow)
    launch { tile.animateTo(1f, spring(dampingRatio = 0.6f, stiffness = 220f)) }
    delay(280)
    launch { left.animateTo(1.18f, firm) }                         // out of step:
    launch { delay(140); right.animateTo(0.72f, firm) }            // the listings disagree
    delay(820)
    proof.animateTo(1f, tween(260, easing = FastOutSlowInEasing))  // the proof mark drops…
    launch { left.animateTo(1f, bouncy) }                           // …and locks them level
    launch { right.animateTo(1f, bouncy) }
    launch { ring.animateTo(1f, tween(700, easing = FastOutSlowInEasing)) }
    launch { tile.snapTo(1.06f); tile.animateTo(1f, bouncy) }
    delay(260)
    word.animateTo(1f, tween(520, easing = FastOutSlowInEasing))
    delay(380)
    exit.animateTo(1f, tween(320, easing = FastOutSlowInEasing))
}

@Composable
private fun Mark(size: Dp, s: Story) {
    val u = size / 512
    val name = stringResource(R.string.app_name)
    Box(contentAlignment = Alignment.Center) {
        // Flat lime ring that pulses out when the pillars lock.
        Canvas(Modifier.size(size * 1.9f)) {
            val p = s.ring.value
            if (p in 0.001f..0.999f) drawCircle(Lime.copy(alpha = 1f - p), radius = size.toPx() * (0.55f + 0.4f * p), style = Stroke(width = 3.dp.toPx() * (1f - p) + 1f))
        }
        Box(
            Modifier.size(size).graphicsLayer {
                val t = s.tile.value
                scaleX = 0.55f + 0.45f * t; scaleY = scaleX
                rotationZ = -14f * (1f - t.coerceAtMost(1f))
                alpha = t.coerceIn(0f, 1f)
            }.clip(RoundedCornerShape(u * 112)).background(Indigo).semantics { contentDescription = name },
        ) {
            listOf(134 to s.left, 302 to s.right).forEach { (x, a) ->
                Box(Modifier.offset(u * x, u * 124).size(u * 76, u * 264)
                    .graphicsLayer { scaleY = a.value.coerceAtLeast(0f); transformOrigin = TransformOrigin(0.5f, 1f) }
                    .clip(RoundedCornerShape(u * 22)).background(Paper))
            }
            Box(Modifier.offset(u * 200, u * 210).size(u * 112, u * 92)
                .graphicsLayer { translationY = -size.toPx() * 0.9f * (1f - s.proof.value); alpha = s.proof.value.coerceIn(0f, 1f) }
                .background(Lime))
        }
    }
}

@Composable
fun Splash(nav: NavHostController) {
    val app = LocalApp.current
    val reduced = reducedMotion()
    val story = remember { Story(if (reduced) 1f else 0f) }
    LaunchedEffect(Unit) {
        val started = System.currentTimeMillis()
        launch { if (!reduced) story.play() }
        val ok = app.refreshSession()
        delay((if (reduced) 600 else STORY_MS) - (System.currentTimeMillis() - started).coerceAtMost(STORY_MS))
        nav.reset(when { ok -> "home"; app.welcomed -> "signin"; else -> "welcome" })
    }
    SystemBars(lightIcons = true)
    Column(
        Modifier.fillMaxSize().background(Ink).graphicsLayer { val e = story.exit.value; alpha = 1f - e; scaleX = 1f + 0.08f * e; scaleY = scaleX },
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center,
    ) {
        Mark(132.dp, story)
        Spacer(Modifier.height(20.dp))
        Image(painterResource(R.drawable.halisi_wordmark_on_dark), null, Modifier.height(36.dp)
            .graphicsLayer { val w = story.word.value; alpha = w; translationY = 24.dp.toPx() * (1f - w) })
    }
}
