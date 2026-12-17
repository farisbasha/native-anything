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
        setContent {
          // a View's touch target and accessibility frame are its own bounds; Compose would widen clickables to 48 dp
          val vc = androidx.compose.ui.platform.LocalViewConfiguration.current
          val noMin = remember(vc) {
              object : androidx.compose.ui.platform.ViewConfiguration by vc {
                  override val minimumTouchTargetSize get() = androidx.compose.ui.unit.DpSize.Zero
              }
          }
          androidx.compose.runtime.CompositionLocalProvider(androidx.compose.ui.platform.LocalViewConfiguration provides noMin) {
            val app = remember { AppState(store, start, menu = path == "menu", picker = path == "date") }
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
