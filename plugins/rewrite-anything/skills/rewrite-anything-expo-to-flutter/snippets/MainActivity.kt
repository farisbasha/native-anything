package dev.rewriteanything.streakly_flutter

import android.graphics.Paint
import android.graphics.Typeface
import android.os.Build
import android.text.StaticLayout
import android.text.TextPaint
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

/**
 * Two small platform channels (the Flutter twin of a React Native native module):
 *  - `metrics`: the line box React Native uses for a text size and weight (fontMetricsInt, in px)
 *  - `textBox`: the box and baseline of one string as RN lays it out (StaticLayout), for emoji and symbols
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
                        // the box RN gives a string: android.text.StaticLayout with RN's settings (fallback fonts grow the line)
                        val text = call.argument<String>("text") ?: ""
                        val size = (call.argument<Double>("sizePx") ?: 14.0).toFloat()
                        val weight = call.argument<Int>("weight") ?: 400
                        val paint = TextPaint(Paint.ANTI_ALIAS_FLAG)
                        paint.typeface = if (Build.VERSION.SDK_INT >= 28) {
                            Typeface.create(Typeface.DEFAULT, weight, false)
                        } else {
                            Typeface.DEFAULT
                        }
                        paint.textSize = size
                        paint.isSubpixelText = true
                        paint.isLinearText = true
                        val b = StaticLayout.Builder.obtain(text, 0, text.length, paint, 100000)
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
