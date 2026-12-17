package dev.rewriteanything.minimaltodo

// Calibration screen (route /calib, never part of the proof). Question: which font file does the ORIGINAL's TextView use?
// A TextView inside this app draws "Mar 14, 2030  6:30 PM" at 12 sp 304 px wide; the original (targetSdk 23) draws it 314 px wide,
// same glyph height. Rows: the Roboto files in /system/fonts (listed), then the sample drawn with Typeface.DEFAULT and with each
// static Roboto file found, as ViewText.
import android.graphics.Typeface
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import java.io.File

@Composable
fun CalibScreen() {
    val files = remember { File("/system/fonts").listFiles().orEmpty().map { it.name }.filter { it.startsWith("Roboto") }.sorted() }
    val statics = remember(files) {
        files.filter { it.contains("Static") || it == "Roboto-Regular.ttf" || it == "Roboto-Medium.ttf" }
            .mapNotNull { f -> runCatching { f to Typeface.createFromFile("/system/fonts/$f") }.getOrNull() }
    }
    Column(Modifier.fillMaxSize().background(Color.White)) {
        ViewText("fonts: " + files.joinToString(" "), 9f, Color.Black, Modifier.height(60.dp), maxLines = 6)
        // row pairs: label, then the 12 sp sample; first Typeface.DEFAULT
        ViewText("DEFAULT", 9f, Color.Gray, Modifier.height(14.dp))
        ViewText("Mar 14, 2030  6:30 PM", 12f, Color.Black, Modifier.height(24.dp))
        for ((name, tf) in statics) {
            ViewText(name, 9f, Color.Gray, Modifier.height(14.dp))
            ViewText("Mar 14, 2030  6:30 PM", 12f, Color.Black, Modifier.height(24.dp), typeface = tf)
            ViewText("Minimal", 20f, Color.Black, Modifier.height(30.dp), typeface = tf)
        }
    }
}
