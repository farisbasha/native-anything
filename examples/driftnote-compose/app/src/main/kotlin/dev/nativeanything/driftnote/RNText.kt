package dev.nativeanything.driftnote

// RN <Text> in Compose: the same Android text engine, called the same way.
//
// React Native (Fabric) lays a Text out with android.text.StaticLayout and draws that layout on the
// canvas (react/views/text/TextLayoutManager.kt createLayout / buildLayout, PreparedLayoutTextView.onDraw):
//   - font size = ceil(sp * density * fontScale) whole pixels (TextAttributeProps / PixelUtil);
//   - TextPaint with ANTI_ALIAS plus isSubpixelText and isLinearText (CustomStyleSpan.apply). Without those
//     two flags a StaticLayout uses hinted advances and a line comes out about 1% narrower than RN's;
//   - includeFontPadding = true, break strategy high quality, hyphenation none, setLineSpacing(0, 1),
//     useLineSpacingFromFallbacks (emoji and symbol fonts grow the line the same way in both);
//   - a `lineHeight` becomes CustomLineHeightSpan (half-leading split ceil above / floor below, first
//     line top and last line bottom pulled in);
//   - width: assigned by the parent = ceil(width) (EXACTLY), else min(ceil(desired), floor(maxWidth)).
// Calling StaticLayout here instead of BasicText makes lines, baselines and glyph advances identical.
// Pair it with RNLayout.kt (`Modifier.rnLeaf(text = true)` is applied here).
import android.graphics.Paint
import android.graphics.Typeface
import android.os.Build
import android.text.Layout as TextLayout
import android.text.SpannableString
import android.text.Spanned
import android.text.StaticLayout
import android.text.TextPaint
import android.text.TextUtils
import android.text.style.LineHeightSpan
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.text
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Constraints
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.min

/** Port of react-native CustomLineHeightSpan (MIT, Meta Platforms): web-like line height. */
private class RNLineHeightSpan(height: Float) : LineHeightSpan {
    val lineHeight: Int = ceil(height.toDouble()).toInt()

    override fun chooseHeight(text: CharSequence, start: Int, end: Int, spanstartv: Int, v: Int, fm: Paint.FontMetricsInt) {
        val leading = lineHeight - ((-fm.ascent) + fm.descent)
        fm.ascent -= ceil(leading / 2.0f).toInt()
        fm.descent += floor(leading / 2.0f).toInt()
        if (start == 0) fm.top = fm.ascent
        if (end == text.length) fm.bottom = fm.descent
    }
}

private class LayoutBox {
    var layout: TextLayout? = null
    var version by mutableIntStateOf(0)
}

/**
 * @param sizeSp RN `fontSize`; @param lineHeightSp RN `lineHeight` (null = the font's own line);
 * @param letterSpacingDp RN `letterSpacing`; @param tabularNums RN `fontVariant: ['tabular-nums']`.
 */
@Composable
fun RNText(
    text: String,
    sizeSp: Float,
    weight: Int,
    color: Color,
    modifier: Modifier = Modifier,
    align: TextAlign? = null,
    maxLines: Int = Int.MAX_VALUE,
    lineHeightSp: Float? = null,
    letterSpacingDp: Float = 0f,
    tabularNums: Boolean = false,
    flex: Float = 0f,
    shrink: Boolean = false,
    margin: RNPad = RNPad(),
    pad: RNPad = RNPad(),
    /** RN `fontFamily`: the base typeface (an icon font, `Typeface.create("sans-serif-medium", NORMAL)`); null = the system font. */
    typeface: Typeface? = null,
) {
    val density = LocalDensity.current
    val scale = density.density * density.fontScale
    val sizePx = ceil(sizeSp * scale)
    val padL = pad.start.value * density.density
    val padT = pad.top.value * density.density
    val padR = pad.end.value * density.density
    val padB = pad.bottom.value * density.density
    val box = remember { LayoutBox() }
    val paint = remember(weight, sizePx, color, letterSpacingDp, tabularNums, typeface) {
        TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            this.typeface = (typeface ?: Typeface.DEFAULT).let { if (Build.VERSION.SDK_INT >= 28) { if (weight >= 700) Typeface.create(it, Typeface.BOLD) else Typeface.create(it, weight, false) } else it }
            textSize = sizePx
            isSubpixelText = true // CustomStyleSpan sets both: unhinted, unrounded advances
            isLinearText = true
            this.color = color.toArgb()
            if (letterSpacingDp != 0f) letterSpacing = letterSpacingDp * density.density / sizePx
            if (tabularNums) fontFeatureSettings = "tnum"
        }
    }
    val spannable = remember(text, lineHeightSp, scale) {
        SpannableString(text).also {
            if (lineHeightSp != null && text.isNotEmpty()) {
                it.setSpan(RNLineHeightSpan(lineHeightSp * scale), 0, text.length, Spanned.SPAN_INCLUSIVE_INCLUSIVE)
            }
        }
    }
    val alignment = when (align) {
        TextAlign.Center -> TextLayout.Alignment.ALIGN_CENTER
        TextAlign.End, TextAlign.Right -> TextLayout.Alignment.ALIGN_OPPOSITE
        else -> TextLayout.Alignment.ALIGN_NORMAL
    }
    Layout(
        content = {},
        modifier = modifier.rnLeaf(flex, text = true, margin = margin, shrink = shrink).semantics { this.text = AnnotatedString(text) }.drawBehind {
            box.version // redraw when a new layout was built
            val l = box.layout ?: return@drawBehind
            translate(padL, padT) { l.draw(drawContext.canvas.nativeCanvas) }
        },
    ) { _, c ->
        val avail = if (c.hasBoundedWidth) c.maxWidth - padL - padR else Float.POSITIVE_INFINITY
        val exact = c.hasBoundedWidth && c.minWidth == c.maxWidth && c.minWidth > 0
        val desired = ceil(TextLayout.getDesiredWidth(spannable, paint)).toInt()
        val layoutWidth = when {
            exact -> ceil(avail).toInt()
            avail.isInfinite() -> desired
            else -> min(desired, floor(avail).toInt())
        }.coerceAtLeast(0)
        val builder = StaticLayout.Builder.obtain(spannable, 0, spannable.length, paint, layoutWidth)
            .setAlignment(alignment)
            .setLineSpacing(0f, 1f)
            .setIncludePad(true)
            .setBreakStrategy(TextLayout.BREAK_STRATEGY_HIGH_QUALITY)
            .setHyphenationFrequency(TextLayout.HYPHENATION_FREQUENCY_NONE)
        if (maxLines != Int.MAX_VALUE) builder.setEllipsize(TextUtils.TruncateAt.END).setMaxLines(maxLines)
        if (Build.VERSION.SDK_INT >= 28) builder.setUseLineSpacingFromFallbacks(true)
        val l = builder.build()
        box.layout = l
        box.version++
        val w = (layoutWidth + padL + padR).toInt()
        val h = (l.height + padT + padB).toInt()
        layout(w.coerceIn(c.minWidth, c.maxWidth), h.coerceIn(c.minHeight, c.maxHeight)) {}
    }
}
