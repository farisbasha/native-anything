package dev.rewriteanything.minimaltodo

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.runtime.remember
import androidx.compose.ui.graphics.toArgb

/**
 * One activity for the original's MainActivity, AddToDoActivity, SettingsActivity, AboutActivity and ReminderActivity. The launcher opens
 * the list; the proof opens a screen with `--es RwaRoute <route>` (the same routes as the original's route hook): `/`, `/menu`, `/add`,
 * `/edit?id=`, `/date?id=`, `/settings`, `/about`, `/reminder?id=`.
 */
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Palette.manifest.primaryDark.toArgb()
        window.navigationBarColor = android.graphics.Color.BLACK
        val route = intent.getStringExtra("RwaRoute") ?: "/"
        val path = route.substringBefore('?').trim('/')
        val id = route.substringAfter('?', "").split('&').firstOrNull { it.startsWith("id=") }?.removePrefix("id=").orEmpty()
        // a deep-linked form or settings screen opens alone, as the route hook starts its activity alone
        val start = when (path) {
            "add" -> listOf(Screen.Add)
            "edit", "date" -> listOf(Screen.Edit(id))
            "settings" -> listOf(Screen.Settings)
            "about" -> listOf(Screen.About)
            "reminder" -> listOf(Screen.Reminder(id))
            else -> listOf(Screen.List)
        }
        val store = Store(applicationContext)
        val imm = getSystemService(INPUT_METHOD_SERVICE) as android.view.inputmethod.InputMethodManager
        val ime = object : Ime {
            @Suppress("DEPRECATION")
            override fun forceShow() = imm.toggleSoftInput(android.view.inputmethod.InputMethodManager.SHOW_FORCED,
                android.view.inputmethod.InputMethodManager.HIDE_IMPLICIT_ONLY)
            override fun hide() { imm.hideSoftInputFromWindow(window.decorView.windowToken, 0) }
        }
        setContent {
          ViewTouchTargets {
            val app = remember { AppState(store, start, menu = path == "menu", picker = path == "date", ime = ime) }
            // each original Activity sets no windowSoftInputMode; the system resizes the form's window (its EditTexts) and pans the
            // others. One activity here, so the mode follows the screen.
            val top = app.stack.last()
            androidx.compose.runtime.LaunchedEffect(top) {
                window.setSoftInputMode(
                    if (top is Screen.Add || top is Screen.Edit) android.view.WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE
                    else android.view.WindowManager.LayoutParams.SOFT_INPUT_ADJUST_PAN,
                )
            }
            BackHandler { if (!app.back()) finish() }
            when (val s = app.stack.last()) {
                Screen.List -> ListScreen(app)
                Screen.Add, is Screen.Edit -> app.edit?.let { EditScreen(app, it) }
                Screen.Settings -> SettingsScreen(app)
                Screen.About -> AboutScreen(app)
                is Screen.Reminder -> app.items.firstOrNull { it.id == s.id }?.let { ReminderScreen(app, it) }
            }
          }
        }
    }
}

/** A View's touch target and accessibility frame are its own bounds; Compose would widen clickables to 48 dp. Every window's
 *  ComposeView provides its own ViewConfiguration, so a Dialog needs this again inside it. */
@androidx.compose.runtime.Composable
fun ViewTouchTargets(content: @androidx.compose.runtime.Composable () -> Unit) {
    val vc = androidx.compose.ui.platform.LocalViewConfiguration.current
    val noMin = androidx.compose.runtime.remember(vc) {
        object : androidx.compose.ui.platform.ViewConfiguration by vc {
            override val minimumTouchTargetSize get() = androidx.compose.ui.unit.DpSize.Zero
        }
    }
    androidx.compose.runtime.CompositionLocalProvider(androidx.compose.ui.platform.LocalViewConfiguration provides noMin, content = content)
}
