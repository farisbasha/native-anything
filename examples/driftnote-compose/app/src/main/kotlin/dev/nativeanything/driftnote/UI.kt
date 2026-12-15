package dev.nativeanything.driftnote

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.PlatformTextStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineHeightStyle
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

// Shared pieces: RN-style Text, Feather icons, cards, dots, the bottom tab bar.

/** RN draws text in a line box of `fontMetricsInt.bottom - top` (whole pixels); see packs/expo-to-compose/snippets/RNText.kt. */
private fun rnLineBoxPx(sizePx: Float, weight: Int, family: FontFamily?): Int {
    val paint = android.graphics.Paint()
    paint.typeface = if (android.os.Build.VERSION.SDK_INT >= 28) {
        android.graphics.Typeface.create(android.graphics.Typeface.DEFAULT, weight, false)
    } else android.graphics.Typeface.DEFAULT
    paint.textSize = sizePx
    val fm = paint.fontMetricsInt
    return fm.bottom - fm.top
}

/** `<Text style={{ fontSize, fontWeight, letterSpacing, lineHeight }}>` */
@Composable
fun Txt(
    text: String,
    size: Float,
    color: Color,
    modifier: Modifier = Modifier,
    weight: Int = 400,
    kerning: Float = 0f,
    lineHeight: Float? = null,
    maxLines: Int = Int.MAX_VALUE,
    align: TextAlign? = null,
    family: FontFamily? = null,
) {
    val density = LocalDensity.current
    val sizePx = Math.ceil(with(density) { size.sp.toPx() }.toDouble()).toFloat()
    val fontSize = with(density) { sizePx.toSp() }
    val boxPx = with(density) {
        if (lineHeight != null) Math.ceil(lineHeight.sp.toPx().toDouble()).toInt() else rnLineBoxPx(sizePx, weight, family)
    }
    BasicText(
        text = text,
        modifier = modifier,
        style = TextStyle(
            color = color, fontSize = fontSize, fontWeight = FontWeight(weight), fontFamily = family,
            letterSpacing = kerning.sp, textAlign = align ?: TextAlign.Unspecified,
            lineHeight = with(density) { boxPx.toSp() },
            lineHeightStyle = LineHeightStyle(LineHeightStyle.Alignment.Proportional, LineHeightStyle.Trim.None),
            platformStyle = PlatformTextStyle(includeFontPadding = false),
        ),
        maxLines = maxLines,
        overflow = TextOverflow.Ellipsis,
    )
}

val FeatherFamily by lazy { FontFamily(Font(R.font.feather)) }

/** `<Feather name size color />`: the same Feather.ttf and glyph map as the original. */
@Composable
fun Feather(name: String, size: Float, color: Color, modifier: Modifier = Modifier) {
    val cp = featherGlyphs[name] ?: 0xF000
    Txt(String(Character.toChars(cp)), size, color, modifier, family = FeatherFamily, maxLines = 1)
}

/** Typography.fontFamily on Android in the original: 'sans-serif-medium'. */
val MediumFamily: FontFamily by lazy {
    FontFamily(androidx.compose.ui.text.font.Typeface(android.graphics.Typeface.create("sans-serif-medium", android.graphics.Typeface.NORMAL)))
}

@Composable
fun SyncDot(isSynced: Boolean, isOnline: Boolean = true, size: Dp = 8.dp) {
    val p = LocalPalette.current
    val c = if (!isOnline) p.offline else if (!isSynced) p.pending else p.synced
    Box(Modifier.padding(end = 6.dp).size(size).background(c, CircleShape))
}

@Composable
fun Hairline(color: Color, modifier: Modifier = Modifier) {
    val px = 1f / LocalDensity.current.density
    Box(modifier.fillMaxWidth().height(px.dp).background(color))
}

/** Rounded bordered surface (the `card` style used all over the original). */
@Composable
fun CardBox(
    modifier: Modifier = Modifier, radius: Dp = 14.dp, padding: Dp = 16.dp, fill: Color? = null,
    content: @Composable () -> Unit,
) {
    val p = LocalPalette.current
    Box(
        modifier.background(fill ?: p.surface, RoundedCornerShape(radius))
            .border(1.dp, p.surfaceBorder, RoundedCornerShape(radius)).padding(padding),
    ) { content() }
}

enum class TabId { NOTES, SEARCH, SYNC, SETTINGS }

/** `(tabs)/_layout.tsx`: bottom tabs, height 60, paddingTop 6, paddingBottom 8, 12 sp semibold labels. */
@Composable
fun TabBar(active: TabId) {
    val p = LocalPalette.current
    val items = listOf(
        Triple(TabId.NOTES, "Notes", "file-text"), Triple(TabId.SEARCH, "Search", "search"),
        Triple(TabId.SYNC, "Sync", "refresh-cw"), Triple(TabId.SETTINGS, "Settings", "settings"),
    )
    Column(Modifier.fillMaxWidth().background(p.surface)) {
        Hairline(p.surfaceBorder)
        Row(Modifier.fillMaxWidth().height(60.dp).padding(top = 6.dp)) {
            for ((id, label, icon) in items) {
                val c = if (id == active) p.accent else p.textMuted
                Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
                    Feather(icon, 20f, c)
                    Txt(label, 12f, c, weight = 600)
                }
            }
        }
    }
}

/**
 * RN Android `<Switch trackColor={{ false, true }} thumbColor>`: an AppCompat SwitchCompat whose track and thumb
 * drawables get a MULTIPLY colour filter (what ReactSwitch does). The pack's RNSwitch only handles the on colour.
 */
@Composable
fun RNSwitch(checked: Boolean, onColor: Color, offColor: Color, thumb: Color = Color.White) {
    val ctx = androidx.compose.ui.platform.LocalContext.current
    androidx.compose.ui.viewinterop.AndroidView(
        factory = { androidx.appcompat.widget.SwitchCompat(ctx) },
        update = { sw ->
            sw.isChecked = checked
            val track = (if (checked) onColor else offColor).toArgb()
            sw.trackDrawable?.setColorFilter(track, android.graphics.PorterDuff.Mode.MULTIPLY)
            sw.thumbDrawable?.setColorFilter(thumb.toArgb(), android.graphics.PorterDuff.Mode.MULTIPLY)
        },
    )
}
