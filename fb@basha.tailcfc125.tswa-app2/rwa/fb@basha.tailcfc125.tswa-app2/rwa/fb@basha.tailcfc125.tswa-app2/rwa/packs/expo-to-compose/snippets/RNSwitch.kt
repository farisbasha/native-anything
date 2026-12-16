// React Native's Android <Switch> is an AppCompat SwitchCompat; Material 3's Switch draws a
// different control. Host the same view. Needs `androidx.appcompat:appcompat` and an AppCompat
// theme on the application (`Theme.AppCompat.DayNight.NoActionBar`).
import android.content.res.ColorStateList
import android.widget.CompoundButton
import androidx.appcompat.widget.SwitchCompat
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView

@Composable
fun RNSwitch(checked: Boolean, onChange: (Boolean) -> Unit, trackColor: Color, enabled: Boolean = true) {
    val ctx = LocalContext.current
    AndroidView(
        factory = { SwitchCompat(ctx) },
        update = { sw ->
            sw.setOnCheckedChangeListener(null)
            sw.isChecked = checked
            sw.isEnabled = enabled
            sw.trackTintList = ColorStateList(
                arrayOf(intArrayOf(android.R.attr.state_checked), intArrayOf()),
                intArrayOf(trackColor.copy(alpha = 0.5f).toArgb(), 0x4D000000),
            )
            sw.thumbTintList = ColorStateList(
                arrayOf(intArrayOf(android.R.attr.state_checked), intArrayOf()),
                intArrayOf(trackColor.toArgb(), 0xFFECECEC.toInt()),
            )
            sw.setOnCheckedChangeListener(CompoundButton.OnCheckedChangeListener { _, v -> onChange(v) })
        },
    )
}
