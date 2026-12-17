package dev.rewriteanything.minimaltodo

import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffColorFilter
import android.graphics.Typeface
import androidx.annotation.DrawableRes
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.core.content.ContextCompat

/** Absolute position in dp from the top-left of the parent Box (frames measured on the original). */
fun Modifier.at(x: Dp, y: Dp): Modifier = this.offset(x, y)

fun Modifier.label(text: String): Modifier = this.semantics { contentDescription = text }

/**
 * An Android Drawable (PNG, 9-patch or XML) drawn into a Compose box, like an ImageView/background would: the original's own
 * resources and the Support Library 23.1 ones are copied into this app, so the pixels are the same.
 * @param fit null = stretch to the box (a background); else the intrinsic size centred in the box (ImageView FIT_CENTER, no upscale).
 */
@Composable
fun Drawn(
    @DrawableRes id: Int,
    modifier: Modifier,
    tint: Color? = null,
    centred: Boolean = false,
    state: IntArray? = null,
    alpha: Int = 255,
    mode: PorterDuff.Mode = PorterDuff.Mode.SRC_IN,
) {
    val ctx = LocalContext.current
    val d = remember(id, tint, state, alpha, mode) {
        ContextCompat.getDrawable(ctx, id)!!.mutate().apply {
            if (tint != null) colorFilter = PorterDuffColorFilter(tint.toArgb(), mode)
            if (state != null) setState(state)
            setAlpha(alpha)
        }
    }
    Box(
        modifier.drawBehind {
            val w = size.width.toInt()
            val h = size.height.toInt()
            if (centred) {
                val iw = d.intrinsicWidth
                val ih = d.intrinsicHeight
                val l = (w - iw) / 2
                val t = (h - ih) / 2
                d.setBounds(l, t, l + iw, t + ih)
            } else {
                d.setBounds(0, 0, w, h)
            }
            d.draw(drawContext.canvas.nativeCanvas)
        },
    )
}

/** TextDrawable.buildRound (amulyakhare/TextDrawable, MIT): an anti-aliased oval and a centred white letter, Typeface.DEFAULT. */
@Composable
fun LetterCircle(letter: String, color: Int, modifier: Modifier) {
    val fill = remember(color) { Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color } }
    val text = remember {
        Paint().apply {
            isAntiAlias = true
            this.color = android.graphics.Color.WHITE
            typeface = Typeface.DEFAULT
            style = Paint.Style.FILL
            textAlign = Paint.Align.CENTER
            isFakeBoldText = false
        }
    }
    Box(
        modifier.drawBehind {
            val c = drawContext.canvas.nativeCanvas
            val w = size.width.toInt()
            val h = size.height.toInt()
            c.drawOval(0f, 0f, w.toFloat(), h.toFloat(), fill)
            text.textSize = (minOf(w, h) / 2).toFloat()
            c.drawText(letter.uppercase(), (w / 2).toFloat(), h / 2 - (text.descent() + text.ascent()) / 2, text)
        },
    )
}

object C {
    val primary = Color(0xFF3F51B5)
    val primaryDark = Color(0xFF303F9F)
    val accent = Color(0xFF03A9F4)
    val amber = Color(0xFFFFC107)
    val secondaryText = Color(0xFF727272)
    val grey600 = Color(0xFF757575)
    val primaryLightest = Color(0xFFF0F1F9)
    val darkWindow = Color(0xFF303030)
    val lightWindow = Color(0xFFFAFAFA)
    val dkGray = Color(0xFF444444)
}

val Medium: Typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
