package dev.nativeanything.streakly

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.platform.LocalViewConfiguration
import androidx.compose.ui.platform.ViewConfiguration
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

// Port of src/constants/theme.ts: same token names and values.

class Palette(
    val text: Color,
    val background: Color,
    val backgroundElement: Color,
    val backgroundSelected: Color,
    val textSecondary: Color,
    val textMuted: Color,
    val tint: Color,
    val danger: Color,
    val onAccent: Color,
)

val LightColors = Palette(
    text = Color(0xFF000000), background = Color(0xFFFFFFFF), backgroundElement = Color(0xFFF0F0F3),
    backgroundSelected = Color(0xFFE0E1E6), textSecondary = Color(0xFF60646C), textMuted = Color(0xFFB9BBC6),
    tint = Color(0xFF5B5BD6), danger = Color(0xFFE5484D), onAccent = Color(0xFFFFFFFF),
)
val DarkColors = Palette(
    text = Color(0xFFFFFFFF), background = Color(0xFF000000), backgroundElement = Color(0xFF1A1B1E),
    backgroundSelected = Color(0xFF2E3135), textSecondary = Color(0xFFB0B4BA), textMuted = Color(0xFF5A5E66),
    tint = Color(0xFF8B8DF8), danger = Color(0xFFFF6369), onAccent = Color(0xFFFFFFFF),
)

val HabitColors = listOf("#5B5BD6", "#3E9BF7", "#12A594", "#30A46C", "#F5A623", "#F76B15", "#E5484D", "#D6409F")
val HabitIcons = listOf(
    "💧", "🏃", "🧘", "📚", "💪", "🥗", "😴", "✍️",
    "🎸", "🧠", "🚭", "🦷", "💊", "🌱", "🚶", "☀️",
    "🧹", "💰", "📵", "🙏", "🎨", "🍎", "🚴", "❤️",
)

object Spacing {
    val one = 4.dp
    val two = 8.dp
    val three = 16.dp
    val four = 24.dp
    val five = 32.dp
    val six = 64.dp
}

val CardRadius = 28.dp
val CardPadding = Spacing.three + 2.dp
const val AlphaSoft = 0.14f
const val AlphaMedium = 0.25f

fun parseColor(hex: String): Color = Color(("FF" + hex.removePrefix("#")).toLong(16))
fun Color.withAlpha(a: Float) = copy(alpha = a)

/** Motion tokens: one curve, a few durations (src/components/motion.tsx). */
val Ease = CubicBezierEasing(0.2f, 0f, 0f, 1f)
fun <T> timing(ms: Int) = tween<T>(durationMillis = ms, easing = Ease)

val LocalPalette = compositionLocalOf { LightColors }

@Composable
fun AppTheme(dark: Boolean = isSystemInDarkTheme(), content: @Composable () -> Unit) {
    // RN snaps absolute edges to the pixel grid, so x.5 px sizes (8 dp = 22.5 px at 2.8125) come out
    // as the lower pixel as often as the upper one; Compose rounds every size up and drifts down the
    // page. A hair less density makes x.5 round down (see packs/expo-to-compose/mappings/layout-rules.md).
    val d = LocalDensity.current
    CompositionLocalProvider(
        LocalPalette provides if (dark) DarkColors else LightColors,
        LocalDensity provides Density(d.density * 0.9999f, d.fontScale),
        // RN reports the view's own bounds; Compose widens small clickables to 48 dp for accessibility
        LocalViewConfiguration provides object : ViewConfiguration by LocalViewConfiguration.current {
            override val minimumTouchTargetSize get() = DpSize.Zero
        },
        content = content,
    )
}

/** Text styles of the RN `Type` table. */
enum class Type(val size: Int, val weight: Int, val spacing: Float = 0f, val upper: Boolean = false) {
    LargeTitle(34, 800), Title(28, 800), Stat(26, 800), Headline(20, 800), Heading(17, 700),
    Button(16, 700), Body(15, 600), BodyStrong(15, 700), Label(14, 600),
    Overline(13, 600, 0.4f, true), Note(13, 500), Caption(12, 600), Micro(10, 600);

    val fontWeight get() = FontWeight(weight)
}
