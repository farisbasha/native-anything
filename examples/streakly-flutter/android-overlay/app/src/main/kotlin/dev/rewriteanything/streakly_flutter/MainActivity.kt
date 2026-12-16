package dev.rewriteanything.streakly_flutter

import android.graphics.Paint
import android.graphics.Typeface
import android.os.Build
import android.text.SpannableString
import android.text.Spanned
import android.text.StaticLayout
import android.text.TextPaint
import android.text.style.LineHeightSpan
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import kotlin.math.ceil
import kotlin.math.floor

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

/**
 * Small platform channels (the Flutter twin of a React Native native module):
 *  - `textBox`: the line box and baseline React Native gives a text (StaticLayout, as RN does), in px
 *  - `metrics`: Paint.fontMetricsInt of a size and weight (kept for reference; the port uses `textBox`)
 *  - `filesDir`: where the seed hook writes habits.json (same path as the other ports)
 * The route comes from `am start --es RwaRoute /habit/h1` (the proof harness) or habitsapp://habit/h1.
 */
class MainActivity : FlutterActivity() {
    override fun getInitialRoute(): String? =
        intent.getStringExtra("RwaRoute")
            ?: intent.data?.let { "/" + (it.host ?: "") + (it.path ?: "") }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "dev.rewriteanything/platform")
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "filesDir" -> result.success(filesDir.absolutePath)
                    "metrics" -> {
                        val size = (call.argument<Double>("sizePx") ?: 14.0).toFloat()
                        val weight = call.argument<Int>("weight") ?: 400
                        val p = Paint()
                        p.typeface = if (Build.VERSION.SDK_INT >= 28) {
                            Typeface.create(Typeface.DEFAULT, weight, false)
                        } else {
                            Typeface.DEFAULT
                        }
                        p.textSize = size
                        p.isSubpixelText = true // the flags RN's CustomStyleSpan sets: metrics are those of unhinted text
                        p.isLinearText = true
                        val fm = p.fontMetricsInt
                        result.success(listOf(fm.top, fm.ascent, fm.descent, fm.bottom))
                    }
                    "textBox" -> {
                        // the box and baseline of one line as RN lays it out: android.text.StaticLayout with RN's settings,
                        // `lineHeightPx` > 0 through CustomLineHeightSpan (fallback fonts grow the line the same way)
                        val text = call.argument<String>("text") ?: ""
                        val size = (call.argument<Double>("sizePx") ?: 14.0).toFloat()
                        val weight = call.argument<Int>("weight") ?: 400
                        val lineHeightPx = (call.argument<Double>("lineHeightPx") ?: 0.0).toFloat()
                        val paint = TextPaint(Paint.ANTI_ALIAS_FLAG)
                        paint.typeface = if (Build.VERSION.SDK_INT >= 28) {
                            Typeface.create(Typeface.DEFAULT, weight, false)
                        } else {
                            Typeface.DEFAULT
                        }
                        paint.textSize = size
                        paint.isSubpixelText = true
                        paint.isLinearText = true
                        val spannable = SpannableString(text)
                        if (lineHeightPx > 0f && text.isNotEmpty()) {
                            spannable.setSpan(RNLineHeightSpan(lineHeightPx), 0, text.length, Spanned.SPAN_INCLUSIVE_INCLUSIVE)
                        }
                        val b = StaticLayout.Builder.obtain(spannable, 0, spannable.length, paint, 100000)
                            .setLineSpacing(0f, 1f)
                            .setIncludePad(true)
                        if (Build.VERSION.SDK_INT >= 28) b.setUseLineSpacingFromFallbacks(true)
                        val l = b.build()
                        result.success(listOf(l.height, l.getLineBaseline(0)))
                    }
                    else -> result.notImplemented()
                }
            }
    }
}
