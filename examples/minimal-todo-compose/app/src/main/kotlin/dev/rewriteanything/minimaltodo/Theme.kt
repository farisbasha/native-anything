package dev.rewriteanything.minimaltodo

import androidx.compose.ui.graphics.Color

/**
 * Colours of the original's themes, derived from their definitions (no value is read from a capture):
 *   app styles.xml: CustomStyle.LightTheme / DarkTheme set colorPrimary #3F51B5, colorPrimaryDark #303F9F, colorAccent #03A9F4 (light)
 *   or amber #FFC107 (dark), and android:colorForeground grey600 #757575;
 *   platform Material (android-14.0.0_r1): text colours are colorForeground at primary/secondary content alpha (light 0.87 / 0.60,
 *   dark 1 / 0.7); colorBackground grey_50 #FAFAFA (light) / grey_850 #303030 (dark); list dividers colorForeground at 12 %.
 */
data class Palette(val dark: Boolean) {
    val primary = Color(0xFF3F51B5)
    val primaryDark = Color(0xFF303F9F)
    val accent = if (dark) Color(0xFFFFC107) else Color(0xFF03A9F4)
    val foreground = Color(0xFF757575)
    val background = if (dark) Color(0xFF303030) else Color(0xFFFAFAFA)
    val textPrimary = foreground.copy(alpha = if (dark) 1f else 0.87f)
    val textSecondary = foreground.copy(alpha = if (dark) 0.7f else 0.60f)
    val divider = foreground.copy(alpha = 0.12f)
    /** A TextView with no textColor: textAppearanceSmall = AppCompat textColorSecondary (secondary_text_default_material_*). */
    val viewDefaultText = if (dark) Color(0xB3FFFFFF) else Color(0x8A000000)

    companion object {
        /** Activities whose theme the manifest fixes (CustomStyle.DarkTheme) before their fragment calls setTheme too late. */
        val manifest = Palette(dark = true)
        const val SECONDARY_TEXT = 0xFF727272 // colors.xml secondary_text
        const val PRIMARY_LIGHTEST = 0xFFF0F1F9 // colors.xml primary_lightest
        const val DKGRAY = 0xFF444444 // android.graphics.Color.DKGRAY, list row background in dark mode (MainFragment)
    }
}
