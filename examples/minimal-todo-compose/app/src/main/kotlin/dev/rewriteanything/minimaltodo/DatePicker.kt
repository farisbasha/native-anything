package dev.rewriteanything.minimaltodo

// The date picker of wdullaer/MaterialDateTimePicker 1.5.1 (Apache-2.0) drawn in Compose: header TextViews as ViewText, the month
// grid as a port of MonthView.drawMonthTitle / drawMonthDayLabels / drawMonthNums and SimpleMonthView.drawMonthDay, with the
// library's own integer arithmetic (pixel sizes from getDimensionPixelSize/Offset, int division) so every glyph lands on the same pixel.
import android.graphics.Paint
import android.graphics.Typeface
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.foundation.shape.RoundedCornerShape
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

@Composable
fun DatePicker(millis: Long, dark: Boolean) {
    val ctx = LocalContext.current
    val accent = if (dark) C.amber else C.accent
    val medium = remember { Typeface.createFromAsset(ctx.assets, "fonts/Roboto-Medium.ttf") }
    val d = Date(millis)
    // dialog dim: black at 60 %
    Box(Modifier.fillMaxSize().background(Color(0x99000000)))
    // dialog content 270 dp wide, from (70.5, 77.3) in content coordinates
    // a dialog window's elevation is floating_window_z (16 dp), like the popup menu's; its background has 2 dp corners
    Box(Modifier.at(70.5.dp, 77.3.dp).size(270.1.dp, 528.4.dp).shadow(16.dp, RoundedCornerShape(2.dp)).background(if (dark) Color(0xFF424242) else Color.White, RoundedCornerShape(2.dp))) {
        Box(Modifier.at(0.dp, 0.dp).size(270.1.dp, 30.1.dp).background(darken(accent))) {
            ViewText(SimpleDateFormat("EEEE", Locale.getDefault()).format(d).uppercase(), 12f, Color.White, Modifier.fillMaxSize(),
                hGravity = HGravity.Center, vGravity = VGravity.Center, includePad = false)
        }
        Box(Modifier.at(0.dp, 30.1.dp).size(270.1.dp, 190.dp).background(accent)) {
            // phone sizes come from the library's values-w270dp-h560dp: month 30 dp, day 100 dp, year 30 dp
            ViewText(SimpleDateFormat("MMM", Locale.getDefault()).format(d).uppercase(), 30f, Color.White, Modifier.at(0.dp, 11.1.dp).size(270.1.dp, 35.dp),
                hGravity = HGravity.Center, vGravity = VGravity.Bottom, includePad = false, semanticsLabel = null)
            ViewText(SimpleDateFormat("d", Locale.getDefault()).format(d), 100f, Color.White, Modifier.at(0.dp, 36.2.dp).size(270.1.dp, 107.4.dp),
                hGravity = HGravity.Center, vGravity = VGravity.Center, includePad = false, semanticsLabel = null)
            ViewText(SimpleDateFormat("yyyy", Locale.getDefault()).format(d), 30f, Color(0x76FFFFFF), Modifier.at(0.dp, 143.6.dp).size(270.1.dp, 35.dp),
                hGravity = HGravity.Center, vGravity = VGravity.Top, includePad = false, semanticsLabel = null)
        }
        // The original's header views overlap (day TextView with -10 dp margins inside the "March 14" container). Compose reports only
        // the uncovered part of overlapping semantics siblings, so these nodes are real Views, which the accessibility tree keeps whole.
        HeaderNodes(
            listOf(
                Triple(SimpleDateFormat("MMMM d", Locale.getDefault()).format(d), 0f, 132.6f),
                Triple(SimpleDateFormat("MMM", Locale.getDefault()).format(d).uppercase(), 0f, 35f),
                Triple(SimpleDateFormat("d", Locale.getDefault()).format(d), 25.1f, 107.4f),
                Triple(SimpleDateFormat("yyyy", Locale.getDefault()).format(d), 132.5f, 35f),
            ),
        )
        MonthGrid(d, dark, accent, medium, Modifier.at(8.dp, 220.1.dp).size(254.dp, 252.dp))
        Box(Modifier.at(0.dp, 220.1.dp).size(270.1.dp, 252.2.dp).semantics { contentDescription = "Month grid of days: " + SimpleDateFormat("MMMM d, yyyy", Locale.getDefault()).format(d) })
        // one accessibility node per day, as MonthView's ExploreByTouchHelper reports them ("01 March 2030", "14 March 2030 selected")
        run {
            val first = Calendar.getInstance().apply { time = d; set(Calendar.DAY_OF_MONTH, 1) }
            val offset = first.get(Calendar.DAY_OF_WEEK) - Calendar.SUNDAY
            val sel = Calendar.getInstance().apply { time = d }.get(Calendar.DAY_OF_MONTH)
            val fmt = SimpleDateFormat("dd MMMM yyyy", Locale.getDefault())
            for (day in 1..first.getActualMaximum(Calendar.DAY_OF_MONTH)) {
                val cell = offset + day - 1
                val t = (first.clone() as Calendar).apply { set(Calendar.DAY_OF_MONTH, day) }.time
                val text = fmt.format(t) + if (day == sel) " selected" else ""
                Box(Modifier.at((8f + (cell % 7) * 36.2f).dp, (276.2f + (cell / 7) * 32.4f).dp).size(36.2.dp, 32.4.dp).semantics { contentDescription = text })
            }
        }
        ViewText("CANCEL", 14f, accent, Modifier.at(112.7.dp, 472.4.dp).size(69.3.dp, 48.dp), typeface = medium,
            hGravity = HGravity.Center, vGravity = VGravity.Center)
        ViewText("OK", 14f, accent, Modifier.at(190.1.dp, 472.4.dp).size(64.dp, 48.dp), typeface = medium,
            hGravity = HGravity.Center, vGravity = VGravity.Center)
    }
}

@Composable
private fun MonthGrid(date: Date, dark: Boolean, accent: Color, medium: Typeface, modifier: Modifier) {
    val density = LocalDensity.current.density
    val cal = remember(date) { Calendar.getInstance().apply { time = date } }
    val px = { dp: Float -> (dp * density + 0.5f).toInt() } // getDimensionPixelSize / Offset rounding
    val dayText = if (dark) Color.White else Color(0xFF212121)
    val monthDay = if (dark) Color(0xFFB4B4B4) else Color(0xFF767676)
    Box(
        modifier.drawBehind {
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
}

/** Accessibility-only Views at the original's frames (y and height in dp inside the dialog), full width of the dialog. */
@Composable
private fun HeaderNodes(nodes: List<Triple<String, Float, Float>>) {
    val density = LocalDensity.current.density
    AndroidView(
        factory = { ctx ->
            android.widget.FrameLayout(ctx).apply {
                for ((label, y, h) in nodes) {
                    addView(
                        android.view.View(ctx).apply {
                            contentDescription = label
                            importantForAccessibility = android.view.View.IMPORTANT_FOR_ACCESSIBILITY_YES
                        },
                        android.widget.FrameLayout.LayoutParams(android.view.ViewGroup.LayoutParams.MATCH_PARENT, (h * density + 0.5f).toInt())
                            .apply { topMargin = (y * density + 0.5f).toInt() },
                    )
                }
            }
        },
        // starts below the THURSDAY header: an AndroidView is itself a semantics sibling and would hide what it covers
        modifier = Modifier.at(0.dp, 41.2.dp).size(270.1.dp, 167.6.dp),
    )
}
