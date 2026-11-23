// Brand tokens from branding/brand-guide.md: three flat colours, no gradients, no shadows.
package top.codewitheugene.halisi.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import top.codewitheugene.halisi.R

val Indigo = Color(0xFF3D2BE0)
val Lime = Color(0xFFC8F23A)
val Ink = Color(0xFF121218)
val Paper = Color(0xFFFFFFFF)

@Immutable
data class HalisiColors(
    val canvas: Color, val surface: Color, val line: Color, val controlBorder: Color,
    val text: Color, val textMuted: Color, val gain: Color, val loss: Color, val warn: Color,
    /** Interactive text: Indigo on light, Lime on dark (Indigo is never text on Ink). */
    val link: Color, val dark: Boolean,
)

private val LightTokens = HalisiColors(
    canvas = Paper, surface = Color(0xFFF5F5F8), line = Color(0xFFE6E6EE), controlBorder = Color(0xFF8A8A9A),
    text = Ink, textMuted = Color(0xFF5B5B6B), gain = Color(0xFF15803D), loss = Color(0xFFC62828), warn = Color(0xFFB45309),
    link = Indigo, dark = false,
)
private val DarkTokens = HalisiColors(
    canvas = Ink, surface = Color(0xFF1E1E28), line = Color(0xFF2C2C38), controlBorder = Color(0xFF6E6E80),
    text = Paper, textMuted = Color(0xFFA1A1B0), gain = Color(0xFF4ADE80), loss = Color(0xFFFF6B6B), warn = Color(0xFFFBBF24),
    link = Lime, dark = true,
)

val LocalHalisi = staticCompositionLocalOf { LightTokens }
val tokens: HalisiColors @Composable get() = LocalHalisi.current

@OptIn(ExperimentalTextApi::class)
private fun manrope(w: Int) = Font(R.font.manrope, FontWeight(w), variationSettings = FontVariation.Settings(FontVariation.weight(w)))

@OptIn(ExperimentalTextApi::class)
val Mono = FontFamily(Font(R.font.jetbrains_mono, FontWeight.Normal, variationSettings = FontVariation.Settings(FontVariation.weight(400))))
val Manrope = FontFamily(manrope(500), manrope(600), manrope(700), manrope(800))

/** Tabular figures for every amount. */
const val TNUM = "tnum"

private val type = Typography(
    displayLarge = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.ExtraBold, fontSize = 40.sp, lineHeight = 48.sp, fontFeatureSettings = TNUM),
    headlineLarge = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.Bold, fontSize = 28.sp, lineHeight = 34.sp),
    headlineMedium = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.Bold, fontSize = 22.sp, lineHeight = 27.sp),
    titleLarge = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.Bold, fontSize = 18.sp, lineHeight = 22.sp),
    titleMedium = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.SemiBold, fontSize = 16.sp, lineHeight = 22.sp),
    bodyLarge = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.Medium, fontSize = 16.sp, lineHeight = 24.sp),
    bodyMedium = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.Medium, fontSize = 14.sp, lineHeight = 21.sp),
    labelLarge = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.SemiBold, fontSize = 16.sp, lineHeight = 20.sp),
    labelMedium = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.SemiBold, fontSize = 14.sp, lineHeight = 18.sp),
    bodySmall = TextStyle(fontFamily = Manrope, fontWeight = FontWeight.Medium, fontSize = 12.sp, lineHeight = 18.sp),
)

private val shapes = Shapes(
    small = RoundedCornerShape(12.dp), medium = RoundedCornerShape(20.dp), large = RoundedCornerShape(28.dp),
)

enum class ThemeChoice { SYSTEM, LIGHT, DARK }

@Composable
fun HalisiTheme(choice: ThemeChoice = ThemeChoice.SYSTEM, content: @Composable () -> Unit) {
    val dark = when (choice) { ThemeChoice.SYSTEM -> isSystemInDarkTheme(); ThemeChoice.LIGHT -> false; ThemeChoice.DARK -> true }
    val t = if (dark) DarkTokens else LightTokens
    val scheme = if (dark) darkColorScheme(
        primary = Lime, onPrimary = Ink, secondary = Indigo, onSecondary = Paper, background = Ink, onBackground = Paper,
        surface = Ink, onSurface = Paper, surfaceVariant = t.surface, onSurfaceVariant = t.textMuted, outline = t.controlBorder,
        outlineVariant = t.line, error = t.loss, surfaceContainer = t.surface, surfaceContainerHigh = t.surface,
        surfaceContainerLow = t.surface, surfaceContainerHighest = t.line, primaryContainer = Indigo, onPrimaryContainer = Paper,
    ) else lightColorScheme(
        primary = Indigo, onPrimary = Paper, secondary = Lime, onSecondary = Ink, background = Paper, onBackground = Ink,
        surface = Paper, onSurface = Ink, surfaceVariant = t.surface, onSurfaceVariant = t.textMuted, outline = t.controlBorder,
        outlineVariant = t.line, error = t.loss, surfaceContainer = t.surface, surfaceContainerHigh = t.surface,
        surfaceContainerLow = t.surface, surfaceContainerHighest = t.line, primaryContainer = Indigo, onPrimaryContainer = Paper,
    )
    CompositionLocalProvider(LocalHalisi provides t) {
        MaterialTheme(colorScheme = scheme, typography = type, shapes = shapes, content = content)
    }
}
