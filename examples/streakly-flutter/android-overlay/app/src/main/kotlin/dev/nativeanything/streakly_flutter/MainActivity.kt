package dev.nativeanything.streakly_flutter

import android.graphics.Paint
import android.graphics.Typeface
import android.os.Build
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

/**
 * Two small platform channels (the Flutter twin of a React Native native module):
 *  - `metrics`: the line box React Native uses for a text size and weight (fontMetricsInt, in px)
 *  - `filesDir`: where the seed hook writes habits.json (same path as the other ports)
 * The route comes from `am start --es NativeAnyRoute /habit/h1` (the parity harness) or habitsapp://habit/h1.
 */
class MainActivity : FlutterActivity() {
    override fun getInitialRoute(): String? =
        intent.getStringExtra("NativeAnyRoute")
            ?: intent.data?.let { "/" + (it.host ?: "") + (it.path ?: "") }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "dev.nativeanything/platform")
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
                        val fm = p.fontMetricsInt
                        result.success(listOf(fm.top, fm.ascent, fm.descent, fm.bottom))
                    }
                    else -> result.notImplemented()
                }
            }
    }
}
