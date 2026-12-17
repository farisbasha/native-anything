package dev.rewriteanything.minimaltodo

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

/** Screen frames are measured in dp from the top of the content (below the 24 dp status bar), as the original lays them out. */
const val SCREEN_W = 411.4285f

@Composable
fun Toolbar(title: String?, titleColor: Color, titleX: Float = 16f, nav: Int? = null, navTint: Color? = null, overflow: (@Composable () -> Unit)? = null) {
    Box(Modifier.fillMaxWidth().height(56.dp).background(C.primary)) {
        if (nav != null) Drawn(nav, Modifier.size(56.dp).label("Navigate up"), tint = navTint, centred = true)
        if (title != null) ViewText(title, 20f, titleColor, Modifier.at(titleX.dp, 14.5.dp), typeface = Medium)
        if (overflow != null) Box(Modifier.at(371.4.dp, 3.8.dp).size(40.dp, 48.dp).label("More options")) { overflow() }
    }
}

@Composable
fun Fab(icon: Int, x: Float, y: Float) {
    Box(Modifier.at(x.dp, y.dp).size(56.dp).shadow(6.dp, CircleShape).background(C.amber, CircleShape)) {
        Drawn(icon, Modifier.size(56.dp), centred = true)
    }
}

// ---------------------------------------------------------------- list (MainFragment, list_circle_try.xml)

@Composable
fun ListScreen(items: List<ToDo>, dark: Boolean, menuOpen: Boolean) {
    // The RecyclerView paints primary_lightest only in light mode; in dark mode the AppBarLayout behind it (colorPrimary) shows.
    Box(Modifier.fillMaxSize().background(if (dark) C.primary else C.primaryLightest)) {
        Column(Modifier.at(0.dp, 56.dp).fillMaxWidth()) {
            items.forEachIndexed { i, it ->
                val item = when {
                    i == 0 && Defect.on("d1-circle-colour") -> it.copy(color = 0xFFE57373.toInt())
                    else -> it
                }
                ListRow(item, dark, hideTime = i == 0 && Defect.on("d2-no-time"))
            }
        }
        Toolbar("Minimal", C.grey600, overflow = {
            if (dark) Drawn(R.drawable.abc_ic_menu_moreoverflow_mtrl_alpha, Modifier.size(40.dp, 48.dp), tint = Color(0xB3757575), centred = true)
            else Drawn(R.drawable.ic_menu_overflow_light, Modifier.size(40.dp, 48.dp), centred = true)
        })
        // FAB: inflated with the activity's manifest theme (dark: amber accent) before the fragment sets the light theme
        if (Defect.on("d4-fab-margin")) Fab(R.drawable.ic_add_white_24dp, 331.4f, 603.8f) else Fab(R.drawable.ic_add_white_24dp, 339.4f, 611.8f)
        if (menuOpen) OverflowMenu(dark)
    }
}

@Composable
fun ListRow(item: ToDo, dark: Boolean, hideTime: Boolean = false) {
    val hasTime = item.hasReminder && item.date != null && !hideTime
    val rowH = if (Defect.on("d3-row-height")) 56f else 64f
    // 64 dp row (?android:listPreferredItemHeight) + 1 dp bottom margin; text block centred (RelativeLayout gravity=center)
    Box(Modifier.fillMaxWidth().height((rowH + 1f).dp)) {
        Box(Modifier.fillMaxWidth().height(rowH.dp).background(if (dark) C.dkGray else Color.White)) {
            LetterCircle(item.text.take(1), item.color, Modifier.at(16.dp, ((rowH - 45f) / 2f).dp).size(45.dp))
            Column(
                Modifier.at(77.dp, 0.dp).width((SCREEN_W - 77f).dp).height(rowH.dp),
                verticalArrangement = Arrangement.Center,
            ) {
                ViewText(
                    item.text, 16f, if (dark) Color.White else C.secondaryText, Modifier.fillMaxWidth(),
                    vGravity = VGravity.Bottom, maxLines = if (hasTime) 1 else 2, ellipsize = true,
                )
                if (hasTime) {
                    ViewText(formatDate("MMM d, yyyy  h:mm a", item.date!!), 12f, if (dark) C.amber else C.accent, Modifier.fillMaxWidth())
                }
            }
        }
    }
}

@Composable
fun OverflowMenu(dark: Boolean) {
    val bg = if (dark) C.darkWindow else C.lightWindow
    val fg = if (dark) C.grey600 else Color(0xFF868686)
    Column(Modifier.at(211.4.dp, 3.8.dp).size(196.2.dp, 96.dp).shadow(8.dp, RoundedCornerShape(2.dp)).background(bg, RoundedCornerShape(2.dp))) {
        for (t in if (Defect.on("d5-menu-order")) listOf("About", "Settings") else listOf("Settings", "About")) {
            Box(Modifier.fillMaxWidth().height(48.dp)) {
                ViewText(t, 16f, fg, Modifier.at(16.dp, 13.15.dp))
            }
        }
    }
}

// ---------------------------------------------------------------- add / edit (AddToDoFragment, fragment_add_to_do.xml)

@Composable
fun EditScreen(item: ToDo, dark: Boolean, isNew: Boolean, pickerOpen: Boolean) {
    // The window keeps the manifest's dark theme in both modes; only the reminder row follows the app's light/dark setting.
    Box(Modifier.fillMaxSize().background(C.darkWindow)) {
        Box(Modifier.fillMaxWidth().height(177.5.dp).background(C.primary))
        Toolbar(null, Color.White, nav = R.drawable.ic_clear_white_24dp, navTint = Color.White)
        // Title: TextInputLayout (0, 85.3, 411.4 x 62.9), EditText 32 dp margins, 50 dp high, focused (amber underline)
        Box(Modifier.at(0.dp, 85.3.dp).size(SCREEN_W.dp, 62.9.dp).label("Title"))
        ViewText(if (Defect.on("d6-hint")) "Name" else "Title", 14f, Color.White, Modifier.at(37.9.dp, 83.7.dp), semanticsLabel = null)
        // EditText underline: abc_edit_text_material = 4 dp inset left/right, 7 dp bottom; activated = 2 dp colorAccent line
        Box(Modifier.at(36.dp, 139.33.dp).size(339.4.dp, 2.dp).background(C.amber))
        Field(item.text, Modifier.at(32.dp, 98.3.dp).size(347.4.dp, 49.9.dp), focused = true) { ViewText(it, 18f, Color.White, Modifier.at(3.86.dp, 15.41.dp), semanticsLabel = null) }
        // Description: TextInputLayout (0, 177.5, 411.4 x 93.3)
        Box(Modifier.at(0.dp, 177.5.dp).size(SCREEN_W.dp, 93.3.dp).label("Description"))
        // default underline: 1 dp, measured #606060 on #303030 at px rows 750-752 of the screen
        Box(Modifier.at(36.dp, 261.9.dp).size(339.4.dp, 1.dp).background(Color(0xFF606060)))
        if (item.description.isNotEmpty()) {
            ViewText("Description", 14f, Color(0xFFC1C1C1), Modifier.at(40.8.dp, 202.3.dp), semanticsLabel = null)
        } else {
            ViewText("Description", 18f, Color(0xFFC1C1C1), Modifier.at(37.dp, 220.2.dp), semanticsLabel = null)
        }
        Field(item.description, Modifier.at(32.dp, 210.7.dp).size(347.4.dp, 60.2.dp), focused = false) {
            ViewText(it, 18f, Color.White, Modifier.at(3.86.dp, 4.19.dp).width(337.dp), maxLines = 3, semanticsLabel = null)
        }
        // FAB anchored to the bottom right of the title panel
        Fab(R.drawable.ic_send_white_18dp, 339.55f, 146.64f)
        // Reminder row
        val rowColor = if (dark) Color.White else C.secondaryText
        Drawn(if (dark) R.drawable.ic_alarm_add_white_24dp else R.drawable.ic_add_alarm_grey_200_24dp, Modifier.at(36.dp, 336.36.dp).size(34.dp, 40.dp), centred = true)
        ViewText("Remind Me", 16f, rowColor, Modifier.at(70.1.dp, 337.5.dp).width(171.4.dp), pad = listOf(8.dp, 8.dp, 8.dp, 8.dp))
        val on = item.hasReminder && item.date != null
        SwitchCompat(on && !Defect.on("d7-switch-off"), Modifier.at(241.5.dp, 338.7.dp).size(85.7.dp, 35.4.dp).label(if (on && !Defect.on("d7-switch-off")) "ON" else "OFF"))
        Drawn(R.drawable.ic_content_copy_black_24dp, Modifier.at(336.29.dp, 342.62.dp).size(28.dp, 28.dp), tint = C.grey600)
        if (on) {
            val d = item.date!!
            DateField(formatDate("d MMM, yyyy", d), Modifier.at(36.2.dp, 412.2.dp).size(188.2.dp, 45.dp))
            ViewText("@", 14f, C.amber, Modifier.at(224.4.dp, 421.7.dp).width(25.1.dp), hGravity = HGravity.Center, pad = listOf(4.dp, 4.dp, 4.dp, 4.dp))
            DateField(formatDate("h:mm a", d), Modifier.at(249.5.dp, 412.2.dp).size(125.7.dp, 45.dp))
            ViewText(
                "Reminder set for ${formatDate("d MMM, yyyy", d)}, ${formatDate("h:mm", d)} ${formatDate("a", d)}",
                14f, C.secondaryText, Modifier.at(36.2.dp, 486.5.dp).size(339.dp, 149.dp),
            )
        }
        if (pickerOpen) DatePicker((item.date ?: System.currentTimeMillis()) + if (Defect.on("d8-wrong-day")) 86_400_000L else 0L, dark)
    }
}

/**
 * An EditText: a real BasicTextField (typing, focus, the soft keyboard request, its text in the accessibility tree) whose glyphs
 * are drawn by ViewText like a TextView, because Compose's own text drawing does not match a TextView to the pixel.
 */
@Composable
fun Field(initial: String, modifier: Modifier, focused: Boolean, draw: @Composable (String) -> Unit) {
    var value by remember { mutableStateOf(initial) }
    val focus = remember { FocusRequester() }
    val keyboard = LocalSoftwareKeyboardController.current
    Box(modifier) {
        draw(value)
        BasicTextField(
            value, { value = it }, Modifier.fillMaxSize().focusRequester(focus),
            textStyle = TextStyle(color = Color.Transparent), cursorBrush = SolidColor(Color.Transparent),
        )
    }
    if (focused) LaunchedEffect(Unit) {
        focus.requestFocus()
        keyboard?.show() // AddToDoFragment: imm.toggleSoftInput(SHOW_FORCED)
    }
}

@Composable
fun DateField(text: String, modifier: Modifier) {
    Box(modifier) {
        // 1 dp #606060 underline, 4 dp inset each side, at screen px row 1240 (content dp 448.2, 36 dp below the field top)
        Box(Modifier.at(4.dp, 36.03.dp).fillMaxWidth().padding(end = 8.dp).height(1.dp).background(Color(0xFF606060)))
        ViewText(text, 18f, C.grey600, Modifier.at(0.dp, 9.9.dp).fillMaxSize(), hGravity = HGravity.Center, vGravity = VGravity.Center)
    }
}

/** SwitchCompat (appcompat-v7 23.1): the track and thumb drawables of the Support Library, tinted like the dark theme does. */
@Composable
fun SwitchCompat(on: Boolean, modifier: Modifier) {
    Box(modifier) {
        Drawn(R.drawable.abc_switch_track_mtrl_alpha, Modifier.at(32.81.dp, 10.dp).size(36.dp, 14.dp), tint = if (on) C.amber.copy(alpha = 0.3f) else Color(0x4DFFFFFF))
        Drawn(
            if (on) R.drawable.abc_btn_switch_to_on_mtrl_00012 else R.drawable.abc_btn_switch_to_on_mtrl_00001,
            Modifier.at(if (on) 46.81.dp else 25.81.dp, 0.dp).size(35.dp, 35.dp),
            tint = if (on) C.amber else C.grey300,
        )
    }
}

val C.grey300 get() = Color(0xFFE0E0E0)

// ---------------------------------------------------------------- settings (SettingsFragment, PreferenceFragment)

@Composable
fun SettingsScreen(dark: Boolean) {
    Box(Modifier.fillMaxSize().background(if (dark) C.darkWindow else C.lightWindow)) {
        Toolbar("Minimal", if (dark) C.grey600 else Color.White, titleX = 59.8f, nav = R.drawable.abc_ic_ab_back_mtrl_am_alpha, navTint = Color.White)
        ViewText("Night Mode", 16f, if (dark) C.grey600 else C.grey600, Modifier.at(16.dp, 72.dp))
        ViewText(if (dark != Defect.on("d9-summary")) "Night mode is on" else "Night mode is off", 14f, if (dark) Color(0xFF5A5A5A) else Color(0xFFAAAAAA), Modifier.at(16.dp, 93.7.dp))
        Drawn(
            if (dark) R.drawable.abc_btn_check_to_on_mtrl_015 else R.drawable.abc_btn_check_to_on_mtrl_000,
            Modifier.at(363.4.dp, 61.dp).size(32.dp, 32.dp), tint = if (dark) C.amber else C.grey600, centred = true,
        )
        Box(Modifier.at(0.dp, 110.dp).fillMaxWidth().height(1.dp).background(if (dark) Color(0x1FFFFFFF) else Color(0x1F000000)))
    }
}

// ---------------------------------------------------------------- about (AboutFragment, fragment_about.xml)

@Composable
fun AboutScreen(dark: Boolean) {
    val fg = if (dark) Color.White else C.grey600
    Box(Modifier.fillMaxSize().background(if (dark) C.darkWindow else C.lightWindow)) {
        Toolbar("Minimal", if (dark) C.grey600 else Color.White, titleX = 59.8f, nav = R.drawable.abc_ic_ab_back_mtrl_am_alpha, navTint = Color.White)
        Drawn(R.mipmap.ic_launcher, Modifier.at(155.7.dp, 106.dp).size(100.dp, 100.dp))
        ViewText("Minimal", 24f, fg, Modifier.at(0.dp, 206.1.dp).width(SCREEN_W.dp), hGravity = HGravity.Center)
        ViewText("Version: 0.1", 14f, fg, Modifier.at(0.dp, 242.7.dp).width(SCREEN_W.dp), hGravity = HGravity.Center)
        ViewText("Made by Avjinder", 20f, fg, Modifier.at(0.dp, 278.1.dp).width(SCREEN_W.dp), hGravity = HGravity.Center)
        ViewText("You can contact me at", 16f, fg, Modifier.at(0.dp, 309.3.dp).width(SCREEN_W.dp), hGravity = HGravity.Center)
        ViewText("avisekhon2@gmail.com", 16f, if (dark) C.amber else C.accent, Modifier.at(120.4.dp, 335.2.dp))
    }
}

// ---------------------------------------------------------------- reminder (ReminderFragment, fragment_reminder.xml)

@Composable
fun ReminderScreen(item: ToDo, dark: Boolean) {
    Box(Modifier.fillMaxSize().background(C.darkWindow)) {
        Toolbar("Minimal", if (dark) C.grey600 else Color(0xDE757575))
        Box(Modifier.at(0.dp, 56.dp).fillMaxWidth().height(150.dp).background(C.primary)) {
            ViewText(item.text, 20f, Color.White, Modifier.fillMaxSize(), vGravity = VGravity.Center, pad = listOf(16.dp, 0.dp, 0.dp, 0.dp), maxLines = 1, ellipsize = true)
        }
        Drawn(if (dark) R.drawable.ic_snooze_white_24dp else R.drawable.ic_snooze_black_24dp, Modifier.at(24.dp, 254.5.dp).size(24.dp, 24.dp))
        ViewText("Snooze", 16f, if (dark) Color.White else C.secondaryText, Modifier.at(16.dp, 246.5.dp).width(187.8.dp), pad = listOf(40.dp, 8.dp, 8.dp, 8.dp))
        ViewText("10 Minutes", 16f, Color(0x80FFFFFF), Modifier.at(207.6.dp, 254.5.dp))
        Drawn(R.drawable.abc_textfield_default_mtrl_alpha, Modifier.at(205.6.dp, 280.dp).size(141.8.dp, 6.dp), tint = Color(0x8AFFFFFF))
        Box(Modifier.at(0.dp, 635.4.dp).fillMaxWidth().height(48.dp).background(if (Defect.on("d10-remove-colour")) (if (dark) C.amber else C.accent) else C.primary)) {
            ViewText("REMOVE", 14f, Color.White, Modifier.fillMaxSize(), typeface = Medium, hGravity = HGravity.Center, vGravity = VGravity.Center)
        }
    }
}
