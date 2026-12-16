package dev.rewriteanything.driftnote

// RN <TextInput> (single line) on Android is a ReactEditText: a platform EditText whose text is laid
// out by the platform (gravity centre-vertical, integer line placement, subpixel/linear text flags).
// Compose's BasicTextField draws through its own text stack, so glyph edges and the vertical offset differ
// by a pixel. Host the same view. Put it as the only child of an `RNView` with the field's height, padding
// and background, with `flex = 1f` so it gets the whole padded box (see Field in the Streakly Screens.kt).
import android.graphics.Typeface
import android.os.Build
import android.text.Editable
import android.text.TextWatcher
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.widget.EditText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.viewinterop.AndroidView
import kotlin.math.ceil

@Composable
fun RNTextInput(
    value: String,
    onChange: (String) -> Unit,
    placeholder: String,
    sizeSp: Float,
    color: Color,
    placeholderColor: Color,
    modifier: Modifier = Modifier,
    flex: Float = 1f,
    maxLength: Int = Int.MAX_VALUE,
) {
    val ctx = LocalContext.current
    val density = LocalDensity.current
    val sizePx = ceil(sizeSp * density.density * density.fontScale)
    AndroidView(
        factory = {
            EditText(ctx).apply {
                background = null
                setPadding(0, 0, 0, 0)
                gravity = Gravity.CENTER_VERTICAL or Gravity.START
                isSingleLine = true
                // the field box carries the accessibility label (see layout-rules.md)
                importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
                typeface = if (Build.VERSION.SDK_INT >= 28) Typeface.create(Typeface.DEFAULT, 400, false) else Typeface.DEFAULT
            }
        },
        update = { et ->
            et.setTextSize(TypedValue.COMPLEX_UNIT_PX, sizePx)
            et.setTextColor(color.toArgb())
            et.setHintTextColor(placeholderColor.toArgb())
            et.hint = placeholder
            (et.getTag(R_TAG) as? TextWatcher)?.let { et.removeTextChangedListener(it) }
            if (et.text.toString() != value) et.setText(value)
            val w = object : TextWatcher {
                override fun beforeTextChanged(s: CharSequence?, st: Int, c: Int, a: Int) {}
                override fun onTextChanged(s: CharSequence?, st: Int, b: Int, c: Int) {}
                override fun afterTextChanged(s: Editable?) {
                    var t = s?.toString().orEmpty()
                    if (t.length > maxLength) {
                        t = t.take(maxLength)
                        et.setText(t)
                        et.setSelection(t.length)
                    }
                    onChange(t)
                }
            }
            et.addTextChangedListener(w)
            et.setTag(R_TAG, w)
        },
        modifier = modifier.rnLeaf(flex = flex),
    )
}

private const val R_TAG = 0x7f0b0001
