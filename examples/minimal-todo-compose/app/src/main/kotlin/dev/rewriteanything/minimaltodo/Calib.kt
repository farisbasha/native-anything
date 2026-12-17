package dev.rewriteanything.minimaltodo

// Calibration screen (route /calib, never part of the proof). The original's TextViews draw 12, 14 and 20 sp text about 3 % wider
// than a TextView in this app (same glyph height); 16 and 18 sp match. Static and variable Roboto draw the same (calib v2).
// v3: the same strings with paint flag variants. Each block: label row, then 12 sp date, 14 sp version, 20 sp medium title.
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

@Composable
fun CalibScreen() {
    Column(Modifier.fillMaxSize().background(Color.White)) {
        for ((name, f) in listOf("plain" to 0, "subpixel" to 1, "linear" to 2, "subpixel+linear" to 3, "hinting off" to 4)) {
            ViewText(name, 9f, Color.Gray, Modifier.height(14.dp))
            ViewText("Mar 14, 2030  6:30 PM", 12f, Color.Black, Modifier.height(20.dp), flags = f)
            ViewText("Version: 0.1", 14f, Color.Black, Modifier.height(22.dp), flags = f)
            ViewText("Minimal", 20f, Color.Black, Modifier.height(30.dp), typeface = Medium, flags = f)
            ViewText("Buy groceries for the week", 16f, Color.Black, Modifier.height(24.dp), flags = f)
        }
    }
}
