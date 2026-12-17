package dev.rewriteanything.minimaltodo

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.ui.graphics.toArgb

/**
 * One activity for every screen of the original (MainActivity, AddToDoActivity, SettingsActivity, AboutActivity,
 * ReminderActivity). The proof opens a screen with `--es RwaRoute <route>`: `/`, `/menu`, `/add`, `/edit?id=`, `/date?id=`,
 * `/settings`, `/about`, `/reminder?id=`, the same routes as the original's route hook.
 */
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = C.primaryDark.toArgb()
        window.navigationBarColor = android.graphics.Color.BLACK
        val store = Store(applicationContext)
        val route = intent.getStringExtra("RwaRoute") ?: "/"
        val path = route.substringBefore('?').trim('/')
        val id = route.substringAfter('?', "").split('&').firstOrNull { it.startsWith("id=") }?.removePrefix("id=")
        val items = store.load()
        val dark = store.dark
        setContent {
            when (path) {
                "add" -> EditScreen(ToDo(""), dark, isNew = true, pickerOpen = false)
                "edit", "date" -> EditScreen(items.first { it.id == id }, dark, isNew = false, pickerOpen = path == "date")
                "calib" -> CalibScreen()
                "settings" -> SettingsScreen(dark)
                "about" -> AboutScreen(dark)
                "reminder" -> ReminderScreen(items.first { it.id == id }, dark)
                else -> ListScreen(items, dark, menuOpen = path == "menu")
            }
        }
    }
}
