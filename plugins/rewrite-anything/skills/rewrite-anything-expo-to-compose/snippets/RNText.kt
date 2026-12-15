// RN text in Compose: same font size and line box as React Native on Android.
//  - RN rounds the font size up to whole pixels (ReactBaseTextShadowNode: ceil(toPixelFromSP)).
//  - RN's line box is fontMetricsInt.bottom - top of that size (whole pixels), or exactly `lineHeight`.
// Emoji and symbols come from fallback fonts and grow the line: keep the natural line for them.
import android.graphics.Paint
import android.graphics.Typeface
import android.os.Build
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.PlatformTextStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineHeightStyle
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.sp

private fun rnLineBoxPx(sizePx: Float, weight: Int): Int {
    val paint = Paint()
    paint.typeface = if (Build.VERSION.SDK_INT >= 28) Typeface.create(Typeface.DEFAULT, weight, false) else Typeface.DEFAULT
    paint.textSize = sizePx
    val fm = paint.fontMetricsInt
    return fm.bottom - fm.top
}

@Composable
fun RNText(text: String, size: TextUnit, weight: Int, color: Color, modifier: Modifier = Modifier, lineHeight: TextUnit = TextUnit.Unspecified) {
    val density = LocalDensity.current
    val sizePx = Math.ceil(with(density) { size.toPx() }.toDouble()).toFloat()
    val natural = lineHeight == TextUnit.Unspecified && text.any { it.code > 0x2000 }
    val boxPx = with(density) {
        if (lineHeight != TextUnit.Unspecified) Math.ceil(lineHeight.toPx().toDouble()).toInt() else rnLineBoxPx(sizePx, weight)
    }
    val base = TextStyle(color = color, fontSize = with(density) { sizePx.toSp() }, fontWeight = FontWeight(weight))
    BasicText(
        text,
        modifier = when {
            natural -> modifier.heightIn(min = with(density) { boxPx.toDp() })
            lineHeight != TextUnit.Unspecified -> modifier.height(with(density) { boxPx.toDp() })
            else -> modifier
        },
        style = if (natural) base.copy(platformStyle = PlatformTextStyle(includeFontPadding = true))
        else base.copy(
            lineHeight = with(density) { boxPx.toSp() },
            lineHeightStyle = LineHeightStyle(LineHeightStyle.Alignment.Proportional, LineHeightStyle.Trim.None),
            platformStyle = PlatformTextStyle(includeFontPadding = false),
        ),
    )
}
