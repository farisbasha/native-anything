package dev.rewriteanything.minimaltodo

// Calibration screen (route /calib, never part of the proof): the same strings drawn several ways, to find which one a
// TextView of the original draws. Rows: real android.widget.TextView, ViewText (StaticLayout), BoringLayout, hinting off,
// subpixel on, linear on. Compared by hand against the original's captures (port log, iteration 2).
import android.graphics.Paint
import android.graphics.Typeface
import android.text.BoringLayout
import android.text.Layout
import android.text.TextPaint
import android.util.TypedValue
import android.widget.TextView
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView

private val samples = listOf(
    Triple("Mar 14, 2030  6:30 PM", 12f, null as Typeface?),
    Triple("Minimal", 20f, Medium),
    Triple("Version: 0.1", 14f, null),
    Triple("Buy groceries for the week", 16f, null),
)

@Composable
fun CalibScreen() {
    Column(Modifier.fillMaxSize().background(Color.White)) {
        for ((text, sp, tf) in samples) {
            // 1: a real TextView inside the port
            AndroidView({ TextView(it).apply { this.text = text; setTextSize(TypedValue.COMPLEX_UNIT_SP, sp); typeface = tf ?: Typeface.DEFAULT; setTextColor(android.graphics.Color.BLACK) } },
                Modifier.width(400.dp).height(28.dp))
            // 2: ViewText (StaticLayout, ANTI_ALIAS only)
            ViewText(text, sp, Color.Black, Modifier.height(28.dp), typeface = tf)
            // 3..6: drawText variants
            for (v in 0..3) {
                Box(Modifier.width(400.dp).height(28.dp).drawBehind {
                    val p = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
                        typeface = tf ?: Typeface.DEFAULT
                        textSize = sp * density * fontScale
                        color = android.graphics.Color.BLACK
                        when (v) {
                            1 -> hinting = Paint.HINTING_OFF
                            2 -> isSubpixelText = true
                            3 -> isLinearText = true
                        }
                    }
                    if (v == 0) {
                        val m = BoringLayout.isBoring(text, p)!!
                        BoringLayout.make(text, p, 2000, Layout.Alignment.ALIGN_NORMAL, 1f, 0f, m, true).draw(drawContext.canvas.nativeCanvas)
                    } else {
                        drawContext.canvas.nativeCanvas.drawText(text, 0f, -p.fontMetrics.top, p)
                    }
                })
            }
        }
    }
}
