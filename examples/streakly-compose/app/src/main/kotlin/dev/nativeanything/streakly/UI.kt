package dev.nativeanything.streakly

import android.widget.CompoundButton
import androidx.appcompat.widget.SwitchCompat
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.PlatformTextStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.LineHeightStyle
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.foundation.text.BasicText

// Port of src/components/ui.tsx, motion.tsx (press feedback is a plain ripple-less click) and
// src/constants/styles.ts.

/**
 * RN draws text in a line box of `fontMetricsInt.bottom - top` (whole pixels, font padding included),
 * or exactly `lineHeight` rounded up to a pixel. Compose measures with float metrics and comes out
 * 1-2 px shorter, which moves everything below it. Set the Compose line height to RN's box
 * (see packs/expo-to-compose/snippets/RNText.kt).
 */
private fun rnLineBoxPx(sizePx: Float, weight: Int): Int {
    val paint = android.graphics.Paint()
    paint.typeface = if (android.os.Build.VERSION.SDK_INT >= 28) {
        android.graphics.Typeface.create(android.graphics.Typeface.DEFAULT, weight, false)
    } else {
        android.graphics.Typeface.DEFAULT
    }
    paint.textSize = sizePx
    val fm = paint.fontMetricsInt
    return fm.bottom - fm.top
}

/** Themed text: a type style + a theme colour (or an explicit `color`). */
@Composable
fun Txt(
    text: String,
    variant: Type = Type.Body,
    color: Color = LocalPalette.current.text,
    modifier: Modifier = Modifier,
    align: TextAlign? = null,
    maxLines: Int = Int.MAX_VALUE,
    size: TextUnit = variant.size.sp,
    /** Exact line box (RN `lineHeight`), in sp. Unspecified = the font's own line box, like RN. */
    lineHeight: TextUnit = TextUnit.Unspecified,
    weight: Int? = null,
    upper: Boolean = variant.upper,
    spacing: Float = variant.spacing,
) {
    val w = weight ?: variant.weight
    val density = LocalDensity.current
    // RN rounds the font size up to a whole pixel (ReactBaseTextShadowNode: ceil(toPixelFromSP)).
    val sizePx = Math.ceil(with(density) { size.toPx() }.toDouble()).toFloat()
    val fontSize = with(density) { sizePx.toSp() }
    // Emoji and symbol glyphs come from fallback fonts whose metrics grow the line (RN does the same,
    // with font padding): keep the natural line, but never shorter than the font's RN line box.
    val natural = lineHeight == TextUnit.Unspecified && text.any { it.code > 0x2000 }
    val boxPx = with(density) {
        if (lineHeight != TextUnit.Unspecified) Math.ceil(lineHeight.toPx().toDouble()).toInt() else rnLineBoxPx(sizePx, w)
    }
    val style = TextStyle(
        color = color,
        fontSize = fontSize,
        fontWeight = androidx.compose.ui.text.font.FontWeight(w),
        letterSpacing = spacing.sp,
        textAlign = align ?: TextAlign.Unspecified,
        fontFeatureSettings = if (variant == Type.Stat || variant == Type.BodyStrong || variant == Type.Micro) "tnum" else null,
    )
    BasicText(
        text = if (upper) text.uppercase() else text,
        modifier = when {
            natural -> modifier.heightIn(min = with(density) { boxPx.toDp() })
            lineHeight != TextUnit.Unspecified -> modifier.height(with(density) { boxPx.toDp() })
            else -> modifier
        },
        style = if (natural) {
            style.copy(platformStyle = PlatformTextStyle(includeFontPadding = true))
        } else {
            style.copy(
                lineHeight = with(density) { boxPx.toSp() },
                lineHeightStyle = LineHeightStyle(LineHeightStyle.Alignment.Proportional, LineHeightStyle.Trim.None),
                platformStyle = PlatformTextStyle(includeFontPadding = false),
            )
        },
        maxLines = maxLines,
        overflow = TextOverflow.Ellipsis,
    )
}

/** Vertical page with the standard padding, spacing and max width. */
@Composable
fun PageScroll(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {
    Box(modifier.fillMaxWidth().verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
        Column(
            Modifier.fillMaxWidth().widthIn(max = 800.dp)
                .padding(start = Spacing.three, end = Spacing.three, top = Spacing.three, bottom = Spacing.six),
            verticalArrangement = Arrangement.spacedBy(Spacing.three),
            content = content,
        )
    }
}

/** Rounded surface used everywhere. */
@Composable
fun Card(
    modifier: Modifier = Modifier,
    background: Color = LocalPalette.current.backgroundElement,
    padding: androidx.compose.foundation.layout.PaddingValues = androidx.compose.foundation.layout.PaddingValues(CardPadding),
    spacing: Dp = 0.dp,
    horizontal: Alignment.Horizontal = Alignment.Start,
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(
        modifier.background(background, RoundedCornerShape(CardRadius)).padding(padding),
        verticalArrangement = Arrangement.spacedBy(spacing),
        horizontalAlignment = horizontal,
        content = content,
    )
}

@Composable
fun SectionLabel(text: String) {
    Txt(text, Type.Overline, LocalPalette.current.textSecondary, Modifier.padding(bottom = Spacing.two))
}

@Composable
fun IconBubble(icon: String, color: Color, size: Dp = 48.dp) {
    Box(
        Modifier.size(size).clip(CircleShape).background(color.withAlpha(AlphaSoft)),
        contentAlignment = Alignment.Center,
    ) {
        Txt(icon, Type.Body, size = (size.value * 0.48f).sp, color = LocalPalette.current.text, weight = 400)
    }
}

/**
 * Clickable without a ripple (RN Pressable has no feedback unless styled). `label`: an accessible RN
 * Pressable is exposed as one element whose label joins its child texts with ", "; do the same.
 */
@Composable
fun Modifier.tap(enabled: Boolean = true, label: String? = null, onClick: () -> Unit): Modifier =
    clickable(interactionSource = MutableInteractionSource(), indication = null, enabled = enabled, onClick = onClick)
        .then(if (label != null) Modifier.semantics { contentDescription = label } else Modifier)

/** Full-width pill button: `solid` (accent fill) or `soft` (tinted). */
@Composable
fun PrimaryButton(label: String, onPress: () -> Unit, color: Color? = null, disabled: Boolean = false, solid: Boolean = true) {
    val p = LocalPalette.current
    val accent = color ?: p.tint
    val bg by animateColorAsState(if (solid) accent else accent.withAlpha(AlphaSoft), timing(200), label = "bg")
    Box(
        Modifier.fillMaxWidth().height(52.dp).alpha(if (disabled) 0.4f else 1f)
            .clip(CircleShape).background(bg).tap(!disabled, onClick = onPress),
        contentAlignment = Alignment.Center,
    ) {
        Txt(label, Type.Button, if (solid) p.onAccent else accent)
    }
}

/** Circular icon button (back, calendar arrows, remove). */
@Composable
fun RoundButton(
    glyph: String,
    onPress: () -> Unit,
    description: String? = null,
    size: Dp = 40.dp,
    glyphSize: Int = Math.round(size.value * 0.65f),
    background: Color? = LocalPalette.current.backgroundElement,
    disabled: Boolean = false,
) {
    Box(
        Modifier.size(size).alpha(if (disabled) 0.3f else 1f).clip(CircleShape)
            .background(background ?: Color.Transparent)
            .then(if (description != null) Modifier.semantics { contentDescription = description } else Modifier)
            .tap(!disabled, onClick = onPress),
        contentAlignment = Alignment.Center,
    ) {
        Txt(glyph, Type.Body, size = glyphSize.sp, lineHeight = (glyphSize + 2).sp)
    }
}

/** Round check: empty ring, or a filled accent circle with a check mark. */
@Composable
fun CheckButton(done: Boolean, color: Color, onPress: () -> Unit) {
    val p = LocalPalette.current
    val border by animateColorAsState(if (done) color else p.textMuted, timing(200), label = "border")
    val fill by animateColorAsState(if (done) color else Color.Transparent, timing(200), label = "fill")
    Box(
        Modifier.size(40.dp).clip(CircleShape).background(fill).border(2.dp, border, CircleShape)
            .tap(label = if (done) "✓" else null, onClick = onPress),
        contentAlignment = Alignment.Center,
    ) {
        if (done) Txt("✓", Type.Body, p.onAccent, size = 20.sp, lineHeight = 22.sp, weight = 800)
    }
}

/** Segmented control with a pill that slides to the selected option. */
@Composable
fun <T> Segmented(options: List<Pair<T, String>>, value: T, onChange: (T) -> Unit, color: Color? = null) {
    val p = LocalPalette.current
    val index = options.indexOfFirst { it.first == value }.coerceAtLeast(0)
    BoxWithConstraints(Modifier.fillMaxWidth().clip(CircleShape).background(p.backgroundSelected).padding(4.dp)) {
        val segment = maxWidth / options.size
        val x by animateDpAsState(segment * index, timing(260), label = "pill")
        Box(
            Modifier.offset(x = x).width(segment).height(34.dp).clip(CircleShape).background(color ?: p.tint),
        )
        Row(Modifier.fillMaxWidth()) {
            options.forEach { (v, label) ->
                Box(Modifier.weight(1f).height(34.dp).clip(CircleShape).tap(label = label) { onChange(v) }, contentAlignment = Alignment.Center) {
                    Txt(label, Type.Label, if (v == value) p.onAccent else p.text)
                }
            }
        }
    }
}

/** Seven round day toggles, Monday first. */
@Composable
fun WeekdayPicker(value: List<Int>, onChange: (List<Int>) -> Unit, color: Color? = null) {
    val p = LocalPalette.current
    val accent = color ?: p.tint
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        WeekOrder.forEach { d ->
            val selected = d in value
            val bg by animateColorAsState(if (selected) accent else p.backgroundSelected, timing(200), label = "day")
            Box(
                Modifier.size(38.dp).clip(CircleShape).background(bg)
                    .tap { onChange(if (selected) value - d else value + d) },
                contentAlignment = Alignment.Center,
            ) { Txt(WeekdayLetter[d], Type.Label, if (selected) p.onAccent else p.text) }
        }
    }
}

/**
 * RN's Android `Switch` is an AppCompat SwitchCompat; Material3's Switch looks different, so the
 * port hosts the same view (the Compose twin of the iOS pack's UIKit-backed RNSwitch).
 */
@Composable
fun RNSwitch(checked: Boolean, onChange: (Boolean) -> Unit, trackColor: Color, enabled: Boolean = true) {
    val ctx = LocalContext.current
    AndroidView(
        factory = { SwitchCompat(ctx) },
        update = { sw ->
            sw.setOnCheckedChangeListener(null)
            sw.isChecked = checked
            sw.isEnabled = enabled
            sw.trackTintList = android.content.res.ColorStateList(
                arrayOf(intArrayOf(android.R.attr.state_checked), intArrayOf()),
                intArrayOf(trackColor.toArgbInt(), 0x4D000000),
            )
            sw.thumbTintList = android.content.res.ColorStateList(
                arrayOf(intArrayOf(android.R.attr.state_checked), intArrayOf()),
                intArrayOf(0xFF008275.toInt(), 0xFFECECEC.toInt()),
            )
            sw.setOnCheckedChangeListener(CompoundButton.OnCheckedChangeListener { _, v -> onChange(v) })
        },
    )
}

private fun Color.toArgbInt(): Int = toArgb()

@Composable
fun Divider() {
    Box(Modifier.fillMaxWidth().padding(vertical = Spacing.two).height(0.5.dp).background(LocalPalette.current.backgroundSelected))
}
