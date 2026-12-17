package dev.rewriteanything.streakly

import android.widget.CompoundButton
import androidx.appcompat.widget.SwitchCompat
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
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

// Port of src/components/ui.tsx, motion.tsx (press feedback is a plain ripple-less click) and
// src/constants/styles.ts. Layout goes through RNView (RNLayout.kt): Yoga's float sizes and pixel snapping.

/** Themed text: a type style + a theme colour (or an explicit `color`). Drawn by RNText (RN's own text path). */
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
    /** RN `flex: n` on the text. */
    flex: Float = 0f,
    /** RN `flexShrink: 1`. */
    shrink: Boolean = false,
    /** RN margin and padding on the `<Text>` itself. */
    margin: RNPad = RNPad(),
    pad: RNPad = RNPad(),
) {
    RNText(
        if (upper) text.uppercase() else text,
        sizeSp = size.value,
        weight = weight ?: variant.weight,
        color = color,
        modifier = modifier,
        align = align,
        maxLines = maxLines,
        lineHeightSp = if (lineHeight == TextUnit.Unspecified) null else lineHeight.value,
        letterSpacingDp = spacing,
        tabularNums = variant == Type.Stat || variant == Type.BodyStrong || variant == Type.Micro,
        flex = flex,
        shrink = shrink,
        margin = margin,
        pad = pad,
    )
}

/** Vertical page with the standard padding and spacing (RN `PageScroll`): a ScrollView filling the rest. */
@Composable
fun PageScroll(content: @Composable () -> Unit) {
    RNView(flex = 1f, scroll = true) {
        RNView(gap = Spacing.three, pad = RNPad(Spacing.three, Spacing.three, Spacing.three, Spacing.six), content = content)
    }
}

/** Rounded surface used everywhere. */
@Composable
fun Card(
    modifier: Modifier = Modifier,
    background: Color = LocalPalette.current.backgroundElement,
    pad: RNPad = rnPad(CardPadding),
    gap: Dp = 0.dp,
    align: RNAlign = RNAlign.Stretch,
    flex: Float = 0f,
    snap: Boolean = false,
    content: @Composable () -> Unit,
) {
    RNView(
        modifier, gap = gap, pad = pad, align = align, flex = flex, snap = snap,
        shape = RoundedCornerShape(CardRadius), background = background, content = content,
    )
}

@Composable
fun SectionLabel(text: String) {
    Txt(text, Type.Overline, LocalPalette.current.textSecondary, margin = RNPad(bottom = Spacing.two))
}

@Composable
fun IconBubble(icon: String, color: Color, size: Dp = 48.dp) {
    RNView(
        width = size, height = size, align = RNAlign.Center, justify = RNJustify.Center,
        shape = CircleShape, background = color.withAlpha(AlphaSoft),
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
    RNView(
        Modifier.alpha(if (disabled) 0.4f else 1f).tap(!disabled, onClick = onPress),
        height = 52.dp, align = RNAlign.Center, justify = RNJustify.Center, shape = CircleShape, background = bg,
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
    RNView(
        Modifier.alpha(if (disabled) 0.3f else 1f)
            .then(if (description != null) Modifier.semantics { contentDescription = description } else Modifier)
            .tap(!disabled, onClick = onPress),
        width = size, height = size, align = RNAlign.Center, justify = RNJustify.Center,
        shape = CircleShape, background = background ?: Color.Unspecified,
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
    RNView(
        Modifier.tap(label = if (done) "✓" else null, onClick = onPress),
        width = 40.dp, height = 40.dp, align = RNAlign.Center, justify = RNJustify.Center,
        shape = CircleShape, background = fill, border = 2.dp, borderColor = border,
    ) {
        if (done) Txt("✓", Type.Body, p.onAccent, size = 20.sp, lineHeight = 22.sp, weight = 800)
    }
}

/** Segmented control with a pill that slides to the selected option. */
@Composable
fun <T> Segmented(options: List<Pair<T, String>>, value: T, onChange: (T) -> Unit, color: Color? = null) {
    val p = LocalPalette.current
    val index = options.indexOfFirst { it.first == value }.coerceAtLeast(0)
    val pos by animateFloatAsState(index.toFloat(), timing(260), label = "pill")
    val pill = color ?: p.tint
    val padPx = with(LocalDensity.current) { 4.dp.toPx() }
    RNView(
        pad = rnPad(4.dp), row = true, shape = CircleShape, background = p.backgroundSelected,
        behind = { w, h ->
            val segment = (w - 2 * padPx) / options.size
            drawRoundRect(
                pill, Offset(padPx + pos * segment, padPx), Size(segment, h - 2 * padPx),
                CornerRadius(h, h),
            )
        },
    ) {
        options.forEach { (v, label) ->
            RNView(
                Modifier.tap(label = label) { onChange(v) },
                flex = 1f, height = 34.dp, align = RNAlign.Center, justify = RNJustify.Center,
            ) {
                Txt(label, Type.Label, if (v == value) p.onAccent else p.text)
            }
        }
    }
}

/** Seven round day toggles, Monday first. */
@Composable
fun WeekdayPicker(value: List<Int>, onChange: (List<Int>) -> Unit, color: Color? = null) {
    val p = LocalPalette.current
    val accent = color ?: p.tint
    RNView(row = true, justify = RNJustify.SpaceBetween) {
        WeekOrder.forEach { d ->
            val selected = d in value
            val bg by animateColorAsState(if (selected) accent else p.backgroundSelected, timing(200), label = "day")
            RNView(
                Modifier.tap { onChange(if (selected) value - d else value + d) },
                width = 38.dp, height = 38.dp, align = RNAlign.Center, justify = RNJustify.Center,
                shape = CircleShape, background = bg,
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
                intArrayOf(trackColor.toArgb(), 0x4D000000),
            )
            // The RN app draws the checked thumb teal (#008275, the AppCompat accent as shaded by the thumb
            // drawable); the same theme on this side gave a white thumb, so the colour is set explicitly.
            sw.thumbTintList = android.content.res.ColorStateList(
                arrayOf(intArrayOf(android.R.attr.state_checked), intArrayOf()),
                intArrayOf(0xFF008275.toInt(), 0xFFECECEC.toInt()),
            )
            sw.setOnCheckedChangeListener(CompoundButton.OnCheckedChangeListener { _, v -> onChange(v) })
        },
    )
}

@Composable
fun Divider() {
    RNView(height = rnHairline(), margin = rnPad(v = Spacing.two), background = LocalPalette.current.backgroundSelected) {}
}
