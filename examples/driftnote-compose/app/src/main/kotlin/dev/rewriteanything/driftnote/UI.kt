package dev.rewriteanything.driftnote

import android.graphics.Typeface
import androidx.appcompat.widget.SwitchCompat
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.res.ResourcesCompat

// Shared pieces. Layout goes through RNView and text through RNText (packs/expo-to-compose/snippets).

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
    flex: Float = 0f,
    margin: RNPad = RNPad(),
    pad: RNPad = RNPad(),
    typeface: Typeface? = null,
    /** RN `fontFamily` naming a system family (see RNText). */
    fontFamily: String? = null,
    /** The original puts the padding on the Text itself (its element frame includes it), not on a parent View. */
    padInside: Boolean = false,
) {
    if (padInside) {
        RNText(text, sizeSp = size, weight = weight, color = color, modifier = modifier, align = align, maxLines = maxLines,
            lineHeightSp = lineHeight, letterSpacingDp = kerning, flex = flex, margin = margin, pad = pad, typeface = typeface, fontFamily = fontFamily)
        return
    }
    if (pad != RNPad()) {
        // RN: padding belongs to the parent View; the Text element's own frame (what the frame check reads) excludes it
        RNView(pad = pad, flex = flex, margin = margin) {
            RNText(text, sizeSp = size, weight = weight, color = color, modifier = modifier, align = align, maxLines = maxLines,
                lineHeightSp = lineHeight, letterSpacingDp = kerning, typeface = typeface, fontFamily = fontFamily)
        }
        return
    }
    RNText(
        text, sizeSp = size, weight = weight, color = color, modifier = modifier, align = align, maxLines = maxLines,
        lineHeightSp = lineHeight, letterSpacingDp = kerning, flex = flex, margin = margin, typeface = typeface, fontFamily = fontFamily,
    )
}

/**
 * An RN Pressable / accessibilityLabel is one accessibility element with that label (children stay separate elements,
 * so no mergeDescendants). Label = the joined child texts, as RN reports it.
 */
fun Modifier.tap(label: String): Modifier = semantics { contentDescription = label; onClick { true } }

/** The private-use character `<Feather name>` renders (RN reports it as the glyph's label). */
fun glyph(name: String): String = String(Character.toChars(featherGlyphs[name] ?: 0xF000))

/** Typography.fontFamily on Android in the original (NoteCard only): 'sans-serif-medium'. */
const val MediumFamily = "sans-serif-medium"

/** `<Feather name size color />`: the same Feather.ttf and glyph map as the original. */
@Composable
fun Feather(name: String, size: Float, color: Color, margin: RNPad = RNPad()) {
    val ctx = LocalContext.current
    val face = ResourcesCompat.getFont(ctx, R.font.feather)
    Txt(String(Character.toChars(featherGlyphs[name] ?: 0xF000)), size, color, typeface = face, maxLines = 1, margin = margin)
}

@Composable
fun SyncDot(isSynced: Boolean, isOnline: Boolean = true, size: Dp = 8.dp) {
    val p = LocalPalette.current
    val c = if (!isOnline) p.offline else if (!isSynced) p.pending else p.synced
    RNView(width = size, height = size, margin = RNPad(end = 6.dp), shape = CircleShape, background = c) {}
}

/** A bar of `width` dp across the parent (RN `borderBottomWidth: 1`; the hairline variant is `rnHairline()`). */
@Composable
fun Rule(color: Color, width: Dp = 1.dp, margin: RNPad = RNPad()) {
    RNView(height = width, margin = margin, background = color) {}
}

@Composable
fun Hair(color: Color, margin: RNPad = RNPad()) = Rule(color, rnHairline(), margin)

/** Rounded bordered surface (the `card` style used all over the original). */
@Composable
fun CardBox(
    radius: Dp = 14.dp, padding: Dp = 16.dp, flex: Float = 0f, margin: RNPad = RNPad(), snap: Boolean = false,
    fill: Color? = null, modifier: Modifier = Modifier, content: @Composable () -> Unit,
) {
    val p = LocalPalette.current
    RNView(
        modifier, pad = rnPad(padding), flex = flex, margin = margin, snap = snap, shape = RoundedCornerShape(radius),
        background = fill ?: p.surface, border = 1.dp, borderColor = p.surfaceBorder, content = content,
    )
}

enum class TabId { NOTES, SEARCH, SYNC, SETTINGS }

/** `(tabs)/_layout.tsx`: bottom tabs, height 60, paddingTop 6, paddingBottom 8, 12 sp semibold labels, hairline top border. */
@Composable
fun TabBar(active: TabId) {
    val p = LocalPalette.current
    val items = listOf(
        Triple(TabId.NOTES, "Notes", "file-text"), Triple(TabId.SEARCH, "Search", "search"),
        Triple(TabId.SYNC, "Sync", "refresh-cw"), Triple(TabId.SETTINGS, "Settings", "settings"),
    )
    RNView(height = 60.dp, background = p.surface) {
        Hair(p.surfaceBorder)
        RNView(row = true, pad = RNPad(top = 6.dp), flex = 1f) {
            for ((id, label, icon) in items) {
                val c = if (id == active) p.accent else p.textMuted
                RNView(flex = 1f, align = RNAlign.Center) {
                    // calibrated on the A22: the original's tab item sits 8 dp lower and the label 3.5 dp below the icon
                    // (bottom-tabs item centring), measured from run 4 (cluster rows at y 2262)
                    Feather(icon, 20f, c, margin = RNPad(top = 8.dp))
                    Txt(label, 12f, c, weight = 600, margin = RNPad(top = 3.5.dp))
                }
            }
        }
    }
}

/**
 * RN Android `<Switch trackColor={{ false, true }} thumbColor>`: an AppCompat SwitchCompat whose track and thumb
 * drawables get a MULTIPLY colour filter (what ReactSwitch does).
 */
@Composable
fun RNSwitchTrack(checked: Boolean, onColor: Color, offColor: Color, thumb: Color = Color.White) {
    val ctx = LocalContext.current
    AndroidView(
        factory = { SwitchCompat(ctx) },
        update = { sw ->
            sw.isChecked = checked
            val track = (if (checked) onColor else offColor).toArgb()
            sw.trackDrawable?.setColorFilter(track, android.graphics.PorterDuff.Mode.MULTIPLY)
            sw.thumbDrawable?.setColorFilter(thumb.toArgb(), android.graphics.PorterDuff.Mode.MULTIPLY)
        },
        modifier = Modifier.rnLeaf(),
    )
}

/** `useSafeAreaInsets().bottom` as a Dp (the navigation bar when the app draws edge to edge). */
@Composable
fun rnNavBarBottom(): Dp {
    val d = androidx.compose.ui.platform.LocalDensity.current
    return with(d) { WindowInsets.navigationBars.getBottom(d).toDp() }
}
