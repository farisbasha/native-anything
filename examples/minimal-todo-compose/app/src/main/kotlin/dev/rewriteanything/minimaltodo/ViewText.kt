package dev.rewriteanything.minimaltodo

// A TextView's text in Compose: the same android.text layout, built and drawn the way TextView does it.
//
// TextView (frameworks/base TextView.java, makeNewLayout / makeSingleLayout) lays text out with StaticLayout (BoringLayout
// for one short line: same metrics and glyphs) and draws it at its padding:
//   - TextPaint(ANTI_ALIAS_FLAG) only: no subpixel and no linear text, so advances are the font's hinted ones;
//   - textSize from XML is read with getDimensionPixelSize: sp * density * fontScale rounded to WHOLE pixels (TextView.java
//     readTextAppearance). setTextSize(sp) in code does not round: pass `roundSize = false` for text sized in code;
//   - includeFontPadding = true, line spacing (0, 1), break strategy HIGH_QUALITY, hyphenation NONE (Android 13+ default);
//   - fallback line spacing only when the APP's targetSdk >= 28 (mUseFallbackLineSpacing): set `fallbackLineSpacing` from
//     the ORIGINAL's targetSdk, not the port's;
//   - maxLines + ellipsize END truncate the last line; `lines = n` fixes the height to n lines;
//   - vertical gravity places the layout inside a taller box (TextView.getVerticalOffset).
// Compose's BasicText uses its own paragraph code (different line boxes and rounding), so a port drawn with it does not
// match a TextView to the pixel; this helper does.
import android.graphics.Paint
import android.graphics.Typeface
import android.text.Layout as TextLayout
import android.text.StaticLayout
import android.text.TextPaint
import android.text.TextUtils
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.platform.LocalWindowInfo
import android.os.SystemClock
import kotlinx.coroutines.delay
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.layout.FirstBaseline
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.text
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlin.math.ceil

enum class VGravity { Top, Center, Bottom }
enum class HGravity { Start, Center, End }

private class Box0 {
    var layout: TextLayout? = null
    var dx = 0f
    var dy = 0f
    var version by mutableIntStateOf(0)
}

/**
 * @param sizeSp `android:textSize`; @param typeface the TextView's typeface (null = Typeface.DEFAULT, Roboto);
 * @param lines `android:lines` (fixed height); @param maxLines `android:maxLines`; @param ellipsize END when true;
 * @param pad TextView padding (start, top, end, bottom) in dp; @param height a fixed height (match_parent or a dimension);
 * @param semanticsLabel what the accessibility tree reports (the text by default; a hint when the text is empty).
 */
@Composable
fun ViewText(
    text: String,
    sizeSp: Float,
    color: Color,
    modifier: Modifier = Modifier,
    typeface: Typeface? = null,
    hGravity: HGravity = HGravity.Start,
    vGravity: VGravity = VGravity.Top,
    lines: Int? = null,
    maxLines: Int = Int.MAX_VALUE,
    ellipsize: Boolean = false,
    pad: List<Dp> = listOf(0.dp, 0.dp, 0.dp, 0.dp),
    height: Dp? = null,
    fallbackLineSpacing: Boolean = false,
    letterSpacingEm: Float = 0f,
    allCaps: Boolean = false,
    includePad: Boolean = true,
    roundSize: Boolean = true,
    /** An EditText (scrollable): with bottom gravity and text taller than its box, TextView.bringTextIntoView scrolls so the last line
     *  sits on the box's bottom, and the text is clipped to the padding box. */
    scrollToGravity: Boolean = false,
    /**
     * A focused EditText's caret at the end of the text, drawn like `Editor`: `abc_text_cursor_material` (2 dp, colorControlActivated)
     * from the line's top to its bottom, left edge at max(0.5, horizontal - 0.5) px; visible by Editor's draw-time rule (below).
     */
    caret: Color? = null,
    semanticsLabel: String? = text,
) {
    val density = LocalDensity.current
    val raw = sizeSp * density.density * density.fontScale
    val px = if (roundSize) (raw + 0.5f).toInt().toFloat() else raw
    val shown = if (allCaps) text.uppercase() else text
    val paint = remember(px, color, typeface, letterSpacingEm) {
        TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            this.typeface = typeface ?: Typeface.DEFAULT
            textSize = px
            this.color = color.toArgb()
            letterSpacing = letterSpacingEm
        }
    }
    val (pl, pt, pr, pb) = pad.map { it.value * density.density }
    val box = remember { Box0() }
    // Editor: visible when (uptime - showCursor) % 1000 < 500 AT DRAW TIME (shouldRenderCursor); it re-invalidates every 500 ms only
    // while the window has focus (Blink, onWindowFocusChanged). Without focus no redraw comes, so the screen keeps its last frame.
    var showCursor by remember { mutableLongStateOf(SystemClock.uptimeMillis()) }
    var tick by remember { mutableIntStateOf(0) }
    val windowFocused = LocalWindowInfo.current.isWindowFocused
    // Editor.onWindowFocusChanged(true) -> makeBlink(): the blink restarts visible when the window gets focus back (a dialog closed)
    LaunchedEffect(windowFocused, caret != null) { if (windowFocused && caret != null) showCursor = SystemClock.uptimeMillis() }
    if (caret != null && windowFocused) {
        LaunchedEffect(showCursor) {
            while (true) {
                delay(500L - (SystemClock.uptimeMillis() - showCursor) % 500L)
                tick++
            }
        }
    }
    val sem = if (semanticsLabel != null) Modifier.semantics { this.text = AnnotatedString(semanticsLabel) } else Modifier
    Layout(
        content = {},
        modifier = modifier.then(sem).drawBehind {
            box.version
            val l = box.layout ?: return@drawBehind
            val clip = scrollToGravity
            if (clip) drawContext.canvas.save()
            if (clip) drawContext.canvas.clipRect(pl, pt, size.width - pr, size.height - pb)
            translate(box.dx, box.dy) {
                l.draw(drawContext.canvas.nativeCanvas)
                tick
                if (caret != null && (SystemClock.uptimeMillis() - showCursor) % 1000L < 500L) {
                    val line = l.lineCount - 1
                    val left = maxOf(0.5f, l.getPrimaryHorizontal(shown.length) - 0.5f).toInt().toFloat()
                    val w = (2 * density.density).toInt().toFloat()
                    drawRect(caret, androidx.compose.ui.geometry.Offset(left, l.getLineTop(line).toFloat()),
                        androidx.compose.ui.geometry.Size(w, (l.getLineBottom(line) - l.getLineTop(line)).toFloat()))
                }
            }
            if (clip) drawContext.canvas.restore()
        },
    ) { _, c ->
        val desired = ceil(TextLayout.getDesiredWidth(shown, paint)).toInt()
        val avail = if (c.hasBoundedWidth) (c.maxWidth - pl - pr).toInt() else desired
        val exact = c.hasBoundedWidth && c.minWidth == c.maxWidth
        val lw = (if (exact) avail else minOf(desired, avail)).coerceAtLeast(0)
        val align = when (hGravity) {
            HGravity.Center -> TextLayout.Alignment.ALIGN_CENTER
            HGravity.End -> TextLayout.Alignment.ALIGN_OPPOSITE
            HGravity.Start -> TextLayout.Alignment.ALIGN_NORMAL
        }
        val b = StaticLayout.Builder.obtain(shown, 0, shown.length, paint, lw)
            .setAlignment(align)
            .setLineSpacing(0f, 1f)
            .setIncludePad(includePad)
            .setBreakStrategy(TextLayout.BREAK_STRATEGY_HIGH_QUALITY)
            .setHyphenationFrequency(TextLayout.HYPHENATION_FREQUENCY_NONE)
            .setUseLineSpacingFromFallbacks(fallbackLineSpacing)
        val ml = lines ?: maxLines
        if (ml != Int.MAX_VALUE) {
            b.setMaxLines(ml)
            if (ellipsize) b.setEllipsize(TextUtils.TruncateAt.END)
        }
        val l = b.build()
        // `lines = n`: TextView's height is n lines of this font, whatever the text holds
        val textH = if (lines != null && l.lineCount < lines) {
            val fm = paint.fontMetricsInt
            l.height + (lines - l.lineCount) * (fm.descent - fm.ascent)
        } else l.height
        val w = if (exact) c.maxWidth else (lw + pl + pr).toInt().coerceIn(c.minWidth, c.maxWidth)
        // the box first (a fixed height, or the parent's exact constraint), then the text inside it: gravity needs the final box
        val h = (height?.let { (it.value * density.density).toInt() } ?: (textH + pt + pb).toInt()).coerceIn(c.minHeight, c.maxHeight)
        val inner = h - pt - pb
        box.layout = l
        box.dx = pl
        box.dy = pt + when (vGravity) {
            VGravity.Top -> 0f
            // TextView.getVerticalOffset: no offset when the text is taller than the box
            VGravity.Center -> if (textH < inner) ((inner - textH) / 2f).toInt().toFloat() else 0f
            VGravity.Bottom -> if (textH < inner || scrollToGravity) (inner - textH).toFloat() else 0f
        }
        box.version++
        // the first line's baseline as FirstBaseline, so baseline-aligned rows (LinearLayout's default) line up like the original
        layout(w, h, mapOf(FirstBaseline to (box.dy + l.getLineBaseline(0)).toInt())) {}
    }
}
