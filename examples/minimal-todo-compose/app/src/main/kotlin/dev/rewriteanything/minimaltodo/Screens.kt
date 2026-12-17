package dev.rewriteanything.minimaltodo

import androidx.compose.foundation.Canvas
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
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp

/** Screen frames are measured in dp from the top of the content (below the 24 dp status bar), as the original lays them out. */
const val SCREEN_W = 411.4285f

@Composable
fun Toolbar(title: String?, titleColor: Color, titleX: Float = 16f, nav: Int? = null, navTint: Color? = null, overflow: (@Composable () -> Unit)? = null) {
    Box(Modifier.fillMaxWidth().height(56.dp).background(C.primary)) {
        if (nav != null) Drawn(nav, Modifier.size(56.dp).label("Navigate up"), tint = navTint, centred = true)
        if (title != null) ViewText(title, 20f, titleColor, Modifier.at(titleX.dp, 14.5.dp), typeface = Medium)
        if (overflow != null) Box(Modifier.at(371.4.dp, 3.8.dp).size(40.dp, 48.dp).label("More options")) { Box(Modifier.at((-1.905).dp, 0.381.dp)) { overflow() } }
    }
}

@Composable
fun Fab(icon: Int, x: Float, y: Float) {
    Box(Modifier.at(x.dp, y.dp).size(56.dp).shadow(6.dp, CircleShape).background(C.amber, CircleShape)) {
        // design_fab_content_size: the icon is scaled to 24 dp whatever its own size (the send icon is an 18 dp PNG)
        Drawn(icon, Modifier.at(16.dp, 16.dp).size(24.dp))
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
        if (Defect.on("d4-fab-margin")) Fab(R.drawable.ic_add_white_24dp, 331.4f, 603.8f) else Fab(R.drawable.ic_add_white_24dp, 339.4f, 611.42f)
        if (menuOpen) OverflowMenu(dark)
    }
}

/** View gravity centres with integer division (rounds down); Arrangement.Center rounds to nearest, 1 px lower on odd remainders. */
private object CenterFloor : Arrangement.Vertical {
    override fun Density.arrange(totalSize: Int, sizes: IntArray, outPositions: IntArray) {
        var y = (totalSize - sizes.sum()) / 2
        sizes.forEachIndexed { i, h -> outPositions[i] = y; y += h }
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
                verticalArrangement = CenterFloor,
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
    Column(Modifier.at(211.4.dp, 3.8.dp).size(196.2.dp, 96.dp).shadow(16.dp, RoundedCornerShape(2.dp)) /* popupElevation = floating_window_z */.background(bg, RoundedCornerShape(2.dp))) {
        for (t in if (Defect.on("d5-menu-order")) listOf("About", "Settings") else listOf("Settings", "About")) {
            Box(Modifier.fillMaxWidth().height(48.dp)) {
                ViewText(t, 16f, fg, Modifier.at(16.dp, 12.77.dp).width(164.2.dp))
            }
        }
    }
}

// ---------------------------------------------------------------- add / edit (AddToDoFragment, fragment_add_to_do.xml)

/**
 * fragment_add_to_do.xml lays the form out with LinearLayout weights over the window height, so every block below the toolbar
 * moves when the soft keyboard (or, with a hardware keyboard, only its 47.2 dp bar) takes part of the window:
 *   panel (weight .5) and reminder container (weight 1.5) share H - 93.3 dp (the description block, wrap_content) 1 : 3;
 *   inside the container, after its 30 dp top margin, the reminder row (weight .5) and the date block (weight 1) share 1 : 2;
 *   inside the date block, the date/time fields (weight 1) and the reminder text (weight 2) share 1 : 2.
 * H = 579.3 dp with the keyboard bar (add, edit), 626.5 dp without it (the date picker hides the keyboard). Measured, see PORT-LOG.
 */
private class FormBox(h: Float) {
    val panel = (h - 93.3f) * 0.25f
    private val container = (h - 93.3f) * 0.75f
    val row = (container - 30f) / 3f
    val dateBlock = (container - 30f) * 2f / 3f
    val panelBottom = 56f + panel
    val rowTop = panelBottom + 93.3f + 30f
    val dateTop = rowTop + row
    val fields = dateBlock / 3f

    companion object {
        val ime = FormBox(579.3f)
    }
}

@Composable
fun EditScreen(item: ToDo, dark: Boolean, isNew: Boolean, pickerOpen: Boolean) {
    // The window keeps the manifest's dark theme in both modes; only the reminder row follows the app's light/dark setting.
    val f = if (pickerOpen) FormBox(626.5f) else FormBox.ime
    val k = FormBox.ime
    val dPanel = f.panelBottom - k.panelBottom // the title block is centred in the panel (gravity center): half of it
    val dRow = (f.rowTop + f.row / 2f) - (k.rowTop + k.row / 2f)
    val dDate = f.dateTop - k.dateTop
    val dText = (f.dateTop + f.fields) - (k.dateTop + k.fields)
    Box(Modifier.fillMaxSize().background(C.darkWindow)) {
        Box(Modifier.fillMaxWidth().height(f.panelBottom.dp).background(C.primary))
        Toolbar(null, Color.White, nav = R.drawable.ic_clear_white_24dp, navTint = Color.White)
        Box(Modifier.at(0.dp, (dPanel / 2f).dp).fillMaxWidth()) {
            // Title: TextInputLayout (0, 85.3, 411.4 x 62.9), EditText 32 dp margins, 50 dp high, focused (amber underline)
            Box(Modifier.at(0.dp, 85.3.dp).size(SCREEN_W.dp, 62.9.dp).label("Title"))
            ViewText(if (Defect.on("d6-hint")) "Name" else "Title", 14f, Color.White, Modifier.at(36.38.dp, 83.3.dp), semanticsLabel = null)
            // EditText underline: abc_edit_text_material = 4 dp inset left/right, 7 dp bottom; activated = 2 dp colorAccent line
            Box(Modifier.at(36.dp, 139.33.dp).size(339.4.dp, 2.dp).background(C.amber))
            Field(item.text, Modifier.at(32.dp, 98.3.dp).size(347.4.dp, 49.9.dp), focused = !pickerOpen) {
                ViewText(it, 18f, Color.White, Modifier.at(3.86.dp, 15.03.dp), semanticsLabel = null, caret = if (pickerOpen) null else C.amber)
            }
        }
        Box(Modifier.at(0.dp, dPanel.dp).fillMaxWidth()) {
            // Description: TextInputLayout (0, 177.5, 411.4 x 93.3)
            Box(Modifier.at(0.dp, 177.5.dp).size(SCREEN_W.dp, 93.3.dp).label("Description"))
            // default underline: 1 dp, measured #606060 on #303030 at px rows 750-752 of the screen
            Box(Modifier.at(36.dp, 261.9.dp).size(339.4.dp, 1.dp).background(Color(0xFF606060)))
            if (item.description.isNotEmpty()) {
                ViewText("Description", 14f, Color(0xFFC1C1C1), Modifier.at(36.6.dp, 195.8.dp), semanticsLabel = null)
            } else {
                ViewText("Description", 18f, Color(0xFFC1C1C1), Modifier.at(35.86.dp, 240.77.dp), semanticsLabel = null)
            }
            Field(item.description, Modifier.at(32.dp, 210.7.dp).size(347.4.dp, 60.2.dp), focused = false) {
                ViewText(it, 18f, Color.White, Modifier.at(3.86.dp, 4.19.dp).width(337.dp), maxLines = 3, semanticsLabel = null)
            }
        }
        // FAB anchored to the bottom right of the title panel
        Fab(R.drawable.ic_send_white_18dp, 339.4f, f.panelBottom - 28f)
        // Reminder row (centred in its weighted row)
        Box(Modifier.at(0.dp, dRow.dp).fillMaxWidth()) {
            val rowColor = if (dark) Color.White else C.secondaryText
            Drawn(if (dark) R.drawable.ic_alarm_add_white_24dp else R.drawable.ic_add_alarm_grey_200_24dp, Modifier.at(36.dp, 336.36.dp).size(34.dp, 40.dp), centred = true)
            ViewText("Remind Me", 16f, rowColor, Modifier.at(70.1.dp, 337.5.dp).width(171.4.dp), pad = listOf(8.dp, 8.dp, 8.dp, 8.dp))
            val on = item.hasReminder && item.date != null && !Defect.on("d7-switch-off")
            SwitchCompat(on, Modifier.at(241.5.dp, 338.7.dp).size(85.7.dp, 35.4.dp).label(if (on) "ON" else "OFF"))
            Drawn(R.drawable.ic_content_copy_black_24dp, Modifier.at(335.4.dp, 342.62.dp).size(31.7.dp, 28.dp), tint = C.grey600)
        }
        if (item.hasReminder && item.date != null) {
            val d = item.date
            Box(Modifier.at(0.dp, dDate.dp).fillMaxWidth()) {
                DateField(formatDate("d MMM, yyyy", d), Modifier.at(36.2.dp, 412.2.dp).size(188.2.dp, 45.dp))
                ViewText("@", 14f, C.amber, Modifier.at(224.4.dp, 422.08.dp).width(25.1.dp), hGravity = HGravity.Center, pad = listOf(4.dp, 4.dp, 4.dp, 4.dp))
                DateField(formatDate("h:mm a", d), Modifier.at(249.5.dp, 412.2.dp).size(125.7.dp, 45.dp))
            }
            ViewText(
                "Reminder set for ${formatDate("d MMM, yyyy", d)}, ${formatDate("h:mm", d)} ${formatDate("a", d)}",
                14f, C.secondaryText, Modifier.at(36.2.dp, (486.5f + dText).dp).size(339.dp, (149f + (f.dateBlock - k.dateBlock) * 2f / 3f).dp),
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
        // text 9.9 dp below the field's top (measured), the frame stays the field's
        ViewText(text, 18f, C.grey600, Modifier.fillMaxSize(), hGravity = HGravity.Center, pad = listOf(0.dp, 9.9.dp, 0.dp, 0.dp))
    }
}

/** SwitchCompat (appcompat-v7 23.1): the track and thumb drawables of the Support Library, tinted like the dark theme does. */
@Composable
fun SwitchCompat(on: Boolean, modifier: Modifier) {
    Box(modifier) {
        // off track = colorForeground (grey600) at 30 %, on track = colorAccent at 30 %; the thumb bitmap keeps its own shadow: tint MULTIPLY
        Drawn(R.drawable.abc_switch_track_mtrl_alpha, Modifier.at(38.9.dp, 10.76.dp).size(31.2.dp, 14.dp), tint = (if (on) C.amber else C.grey600).copy(alpha = 0.3f))
        Drawn(
            if (on) R.drawable.abc_btn_switch_to_on_mtrl_00012 else R.drawable.abc_btn_switch_to_on_mtrl_00001,
            Modifier.at(if (on) 46.43.dp else 27.33.dp, 0.dp).size(35.dp, 35.dp),
            tint = if (on) C.amber else C.grey300, mode = android.graphics.PorterDuff.Mode.MULTIPLY,
        )
    }
}

val C.grey300 get() = Color(0xFFE0E0E0)

// ---------------------------------------------------------------- settings (SettingsFragment, PreferenceFragment)

@Composable
fun SettingsScreen(dark: Boolean) {
    Box(Modifier.fillMaxSize().background(if (dark) C.darkWindow else C.lightWindow)) {
        Toolbar("Minimal", if (dark) C.grey600 else Color.White, titleX = 59.8f, nav = R.drawable.abc_ic_ab_back_mtrl_am_alpha, navTint = Color.White)
        ViewText("Night Mode", 16f, if (dark) C.grey600 else Color(0xFF868686), Modifier.at(16.dp, 72.dp))
        ViewText(if (dark != Defect.on("d9-summary")) "Night mode is on" else "Night mode is off", 14f, if (dark) Color(0xFF606060) else Color(0xFFAAAAAA), Modifier.at(16.dp, 93.7.dp))
        Drawn(
            if (dark) R.drawable.abc_btn_check_to_on_mtrl_015 else R.drawable.abc_btn_check_to_on_mtrl_000,
            Modifier.at(363.4.dp, 76.6.dp).size(32.dp, 32.dp), tint = if (dark) C.amber else Color(0xFFAAAAAA), centred = true,
        )
        Box(Modifier.at(0.dp, 129.14.dp).fillMaxWidth().height(1.dp).background(if (dark) Color(0xFF383838) else Color(0xFFEAEAEA)))
    }
}

// ---------------------------------------------------------------- about (AboutFragment, fragment_about.xml)

@Composable
fun AboutScreen(dark: Boolean) {
    val fg = if (dark) Color(0xFFC1C1C1) else Color(0xFF737373)
    Box(Modifier.fillMaxSize().background(if (dark) C.darkWindow else C.lightWindow)) {
        Toolbar("Minimal", if (dark) C.grey600 else Color.White, titleX = 59.8f, nav = R.drawable.abc_ic_ab_back_mtrl_am_alpha, navTint = Color.White)
        Drawn(R.mipmap.ic_launcher, Modifier.at(155.43.dp, 106.dp).size(100.dp, 100.dp))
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
        ViewText("Snooze", 16f, if (dark) Color.White else C.secondaryText, Modifier.at(16.dp, 246.5.dp).width(187.8.dp), pad = listOf(40.dp, 8.dp, 8.dp, 8.dp), height = 40.dp)
        // MaterialSpinner 1.1.0: text, a 1 dp line over the weighted width, and the arrow of drawSelector (12 dp wide, 6 dp high)
        ViewText("10 Minutes", 16f, C.secondaryText, Modifier.at(207.6.dp, 254.5.dp).width(139.8.dp))
        Box(Modifier.at(207.6.dp, 284.19.dp).size(187.8.dp, 1.dp).background(Color(0xFF606060)))
        Canvas(Modifier.at(375.24.dp, 262.48.dp).size(12.2.dp, 6.dp)) {
            drawPath(Path().apply { moveTo(0f, 0f); lineTo(32f, 0f); lineTo(16f, 15f); close() }, Color(0xFF606060))
        }
        Box(Modifier.at(0.dp, 635.4.dp).fillMaxWidth().height(48.dp).background(if (Defect.on("d10-remove-colour")) (if (dark) C.amber else C.accent) else C.primary)) {
            ViewText("REMOVE", 14f, Color.White, Modifier.fillMaxSize(), typeface = Medium, hGravity = HGravity.Center, vGravity = VGravity.Center)
        }
    }
}
