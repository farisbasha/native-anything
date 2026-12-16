package dev.rewriteanything.driftnote

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color

// Port of src/constants/theme.ts (token names kept so MAPPING.md stays one-to-one).

class Palette(
    val background: Color, val surface: Color, val surfaceBorder: Color,
    val textPrimary: Color, val textSecondary: Color, val textMuted: Color,
    val accent: Color, val accentMuted: Color, val synced: Color,
    val pending: Color, val pendingMuted: Color, val offline: Color, val offlineMuted: Color,
    val danger: Color, val dangerMuted: Color,
)

val LightPalette = Palette(
    Color(0xFFF8FAFC), Color(0xFFFFFFFF), Color(0xFFE2E8F0),
    Color(0xFF0F172A), Color(0xFF334155), Color(0xFF64748B),
    Color(0xFF0284C7), Color(0xFFE0F2FE), Color(0xFF0284C7),
    Color(0xFFD97706), Color(0xFFFEF3C7), Color(0xFF64748B), Color(0xFFF1F5F9),
    Color(0xFFEF4444), Color(0xFFFEE2E2),
)

// The original darkTheme.dangerMuted uses dangerMutedLight (an upstream slip); kept as is.
val DarkPalette = Palette(
    Color(0xFF0B0F17), Color(0xFF161E2E), Color(0xFF26334D),
    Color(0xFFF8FAFC), Color(0xFF94A3B8), Color(0xFF64748B),
    Color(0xFF38BDF8), Color(0xFF075985), Color(0xFF0284C7),
    Color(0xFFD97706), Color(0xFF78350F), Color(0xFF64748B), Color(0xFF1E293B),
    Color(0xFFEF4444), Color(0xFFFEE2E2),
)

val LocalPalette = staticCompositionLocalOf { LightPalette }

@Composable
fun AppTheme(dark: Boolean, content: @Composable () -> Unit) {
    CompositionLocalProvider(LocalPalette provides (if (dark) DarkPalette else LightPalette), content = content)
}
