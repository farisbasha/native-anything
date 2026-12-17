package dev.rewriteanything.minimaltodo

// wdullaer/MaterialDateTimePicker 1.5.1 (Apache-2.0) in Compose. Sizes from the library's layouts and its phone dimensions
// (values-w270dp-h560dp): component width 270 dp, header 30 dp (12 dp text, accent darkened 0.8), selected date 190 dp (month 30 dp,
// day 100 dp with -10 dp margins, year 30 dp, includeFontPadding false, the group centred), month view 252 dp with 8 dp side padding,
// done row 56 dp (8 dp bottom padding) with CANCEL (marginEnd 8 dp) and OK (marginEnd 16 dp), minWidth 64 dp, 8 dp text padding.
// The dialog is centred in the window, with the platform's 0.6 dim and 16 dp window elevation (floating_window_z).
import android.graphics.Paint
import android.graphics.Typeface
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

private fun darken(c: Color): Color = Color(c.red * 0.8f, c.green * 0.8f, c.blue * 0.8f)

/** Height in px of a TextView with includeFontPadding false: descent - ascent of its paint at the whole-pixel size. */
private fun lineNoPad(dp: Float, density: Float): Int {
    val p = Paint().apply { textSize = Math.round(dp * density).toFloat() }
    val fm = p.fontMetricsInt
    return fm.descent - fm.ascent
}

@Composable
fun DatePicker(s: EditState, p: Palette) {
    val ctx = LocalContext.current
    val density = LocalDensity.current.density
    val accent = p.accent
    val medium = remember { Typeface.createFromAsset(ctx.assets, "fonts/Roboto-Medium.ttf") }
    val millis = s.date ?: System.currentTimeMillis()
    val d = Date(millis + if (Defect.on("d8-wrong-day")) 86_400_000L else 0L)
    val f = { pattern: String -> SimpleDateFormat(pattern, Locale.getDefault()).format(d) }
    // selected-date block: month + (day - 20 dp of margins) + year, centred in 190 dp
    val mH = lineNoPad(30f, density)
    val dH = lineNoPad(100f, density)
    val yH = lineNoPad(30f, density)
    val group = mH + dH - (20 * density).toInt() + yH
    val top = (Math.round(190 * density) - group) / 2
    Box(Modifier.fillMaxSize().background(Color.Black.copy(alpha = 0.6f)).tapNothing(), contentAlignment = Alignment.Center) {
        Column(Modifier.width(270.dp).shadow(16.dp, RoundedCornerShape(2.dp)).background(if (p.dark) Color(0xFF424242) else Color.White, RoundedCornerShape(2.dp))) {
            FloorCenter(Modifier.fillMaxWidth().height(30.dp).background(darken(accent)).semantics { contentDescription = f("EEEE").uppercase() },
                horizontal = true) {
                ViewText(f("EEEE").uppercase(), 12f, Color.White, includePad = false, semanticsLabel = null)
            }
            Box(Modifier.fillMaxWidth().height(190.dp).background(accent)) {
                val px = { v: Int -> (v / density).dp }
                ViewText(f("MMM").uppercase(), 30f, Color.White, Modifier.offset(y = px(top)).fillMaxWidth().height(px(mH)),
                    hGravity = HGravity.Center, vGravity = VGravity.Bottom, includePad = false, semanticsLabel = null)
                ViewText(f("d"), 100f, Color.White, Modifier.offset(y = px(top + mH - (10 * density).toInt())).fillMaxWidth().height(px(dH)),
                    hGravity = HGravity.Center, vGravity = VGravity.Center, includePad = false, semanticsLabel = null)
                ViewText(f("yyyy"), 30f, Color.White.copy(alpha = 0x76 / 255f),
                    Modifier.offset(y = px(top + mH + dH - (20 * density).toInt())).fillMaxWidth().height(px(yH)),
                    hGravity = HGravity.Center, includePad = false, semanticsLabel = null)
                // the header's accessible views overlap (negative margins inside the "March 14" container): Views, which keep them whole
                HeaderNodes(
                    listOf(
                        Triple(f("MMMM d"), top, mH + dH - (20 * density).toInt()),
                        Triple(f("MMM").uppercase(), top, mH),
                        // an accessibility frame is clipped to its parent's bounds: the day ends where the "March 14" container ends
                        Triple(f("d"), top + mH - (10 * density).toInt(), minOf(dH, mH + dH - (20 * density).toInt() - (mH - (10 * density).toInt()))),
                        Triple(f("yyyy"), top + mH + dH - (20 * density).toInt(), yH),
                    ),
                )
            }
            // the view animator (270 x 252 dp) carries "Month grid of days: <date>"; the day cells are its children
            Box(Modifier.fillMaxWidth().height(252.dp).semantics { contentDescription = "Month grid of days: " + f("MMMM d, yyyy") }) {
                MonthGrid(d, p.dark, accent, medium, Modifier.padding(horizontal = 8.dp).fillMaxWidth().height(252.dp)) { y, m, day ->
                    s.pickDay(y, m, day)
                }
            }
            Row(Modifier.fillMaxWidth().height(56.dp).padding(bottom = 8.dp), horizontalArrangement = androidx.compose.foundation.layout.Arrangement.End,
                verticalAlignment = Alignment.CenterVertically) {
                Button("CANCEL", accent, medium) { s.picker = false }
                Spacer(Modifier.width(8.dp))
                Button("OK", accent, medium) { s.picker = false }
                Spacer(Modifier.width(16.dp))
            }
        }
    }
}

private fun Modifier.tapNothing(): Modifier = this.tap(null) {}

@Composable
private fun Button(text: String, color: Color, tf: Typeface, onClick: () -> Unit) {
    FloorCenter(Modifier.widthIn(min = 64.dp).height(48.dp).tap(text, onClick), horizontal = true) {
        ViewText(text, 14f, color, Modifier.padding(horizontal = 8.dp), typeface = tf, semanticsLabel = null)
    }
}

/** Accessibility-only Views at the frames the header layout computes (y and height in px inside the 190 dp block). */
@Composable
private fun HeaderNodes(nodes: List<Triple<String, Int, Int>>) {
    AndroidView(
        factory = { c ->
            android.widget.FrameLayout(c).apply {
                for ((label, y, h) in nodes) {
                    addView(
                        android.view.View(c).apply {
                            contentDescription = label
                            importantForAccessibility = android.view.View.IMPORTANT_FOR_ACCESSIBILITY_YES
                        },
                        android.widget.FrameLayout.LayoutParams(android.view.ViewGroup.LayoutParams.MATCH_PARENT, h).apply { topMargin = y },
                    )
                }
            }
        },
        modifier = Modifier.fillMaxSize(),
    )
}

@Composable
private fun MonthGrid(date: Date, dark: Boolean, accent: Color, medium: Typeface, modifier: Modifier, onPick: (Int, Int, Int) -> Unit) {
    val density = LocalDensity.current.density
    val cal = remember(date) { Calendar.getInstance().apply { time = date } }
    val px = { dp: Float -> (dp * density + 0.5f).toInt() } // getDimensionPixelSize / Offset rounding
    val dayText = if (dark) Color.White else Color(0xFF212121)
    val monthDay = if (dark) Color(0xFFB4B4B4) else Color(0xFF767676)
    Box(modifier) {
    Box(
        Modifier.fillMaxSize().drawBehind {
            val c = drawContext.canvas.nativeCanvas
            val header = (56f * density).toInt()
            val labelSize = px(12f)
            val numSize = px(12f)
            val titleSize = px(14f)
            val circle = px(16f)
            val rowH = ((252f * density).toInt() - header) / 6
            val w = size.width.toInt()
            val title = Paint().apply {
                isFakeBoldText = true; isAntiAlias = true; textSize = titleSize.toFloat()
                typeface = Typeface.create("sans-serif", Typeface.BOLD); color = dayText.toArgb(); textAlign = Paint.Align.CENTER
            }
            c.drawText(SimpleDateFormat("MMMM yyyy", Locale.getDefault()).format(date), (w / 2).toFloat(), ((header - labelSize) / 2).toFloat(), title)
            val label = Paint().apply {
                isAntiAlias = true; textSize = labelSize.toFloat(); color = monthDay.toArgb(); typeface = medium
                textAlign = Paint.Align.CENTER; isFakeBoldText = true
            }
            val half = w / 14
            val names = listOf("S", "M", "T", "W", "T", "F", "S")
            for (i in 0 until 7) c.drawText(names[i], ((2 * i + 1) * half).toFloat(), (header - labelSize / 2).toFloat(), label)
            val num = Paint().apply { isAntiAlias = true; textSize = numSize.toFloat(); textAlign = Paint.Align.CENTER }
            val sel = Paint().apply { isAntiAlias = true; color = accent.toArgb(); isFakeBoldText = true }
            val first = (cal.clone() as Calendar).apply { set(Calendar.DAY_OF_MONTH, 1) }
            var j = first.get(Calendar.DAY_OF_WEEK) - Calendar.SUNDAY
            var y = ((rowH + numSize) / 2 - 1) + header
            val dayHalf = w / 14f
            val selected = cal.get(Calendar.DAY_OF_MONTH)
            for (day in 1..cal.getActualMaximum(Calendar.DAY_OF_MONTH)) {
                val x = ((2 * j + 1) * dayHalf).toInt()
                if (day == selected) c.drawCircle(x.toFloat(), (y - numSize / 3).toFloat(), circle.toFloat(), sel)
                num.typeface = Typeface.create(Typeface.DEFAULT, if (day == selected) Typeface.BOLD else Typeface.NORMAL)
                num.color = if (day == selected) android.graphics.Color.WHITE else dayText.toArgb()
                c.drawText("%d".format(day), x.toFloat(), y.toFloat(), num)
                j++
                if (j == 7) { j = 0; y += rowH }
            }
        },
    )
    // one node per day, at MonthView's cells (ExploreByTouchHelper getItemBounds): x = column * width / 7, y = 56 dp + row * rowHeight,
    // rowHeight = (252 dp - 56 dp) / 6 in px; a tap selects the day (DatePickerDialog.onDayOfMonthSelected)
    androidx.compose.foundation.layout.BoxWithConstraints(Modifier.fillMaxSize()) {
        val w = constraints.maxWidth
        val header = (56f * density).toInt()
        val rowH = ((252f * density).toInt() - header) / 6
        val first = (cal.clone() as Calendar).apply { set(Calendar.DAY_OF_MONTH, 1) }
        val offset = first.get(Calendar.DAY_OF_WEEK) - Calendar.SUNDAY
        val selected = cal.get(Calendar.DAY_OF_MONTH)
        val fmt = SimpleDateFormat("dd MMMM yyyy", Locale.getDefault())
        for (day in 1..cal.getActualMaximum(Calendar.DAY_OF_MONTH)) {
            val cell = offset + day - 1
            val t = (first.clone() as Calendar).apply { set(Calendar.DAY_OF_MONTH, day) }
            val label = fmt.format(t.time) + if (day == selected) " selected" else ""
            val x0 = cell % 7 * w / 7
            val x1 = (cell % 7 + 1) * w / 7
            Box(
                Modifier.offset(x = (x0 / density).dp, y = ((header + cell / 7 * rowH) / density).dp)
                    .size(((x1 - x0) / density).dp, (rowH / density).dp)
                    .tap(label) { onPick(t.get(Calendar.YEAR), t.get(Calendar.MONTH), day) },
            )
        }
    }
    }
}
