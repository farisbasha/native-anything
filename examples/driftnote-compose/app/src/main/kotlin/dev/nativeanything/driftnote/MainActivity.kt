package dev.nativeanything.driftnote

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier

/** Same routes as the RN app (expo-router): `/`, `/search`, `/sync`, `/settings`, `/editor?id=`, `/history?id=`, `/trash`. */
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val store = Store(applicationContext)
        // `adb shell am start --es NativeAnyRoute "/editor?id=n1"` (the parity harness) or driftnotenative://editor?id=n1
        val raw = intent.getStringExtra("NativeAnyRoute")
            ?: intent.data?.let { "/" + (it.host ?: "") + (it.path ?: "") + (it.query?.let { q -> "?$q" } ?: "") }
            ?: "/"
        setContent {
            AppTheme(store.themeMode == "dark") {
                val p = LocalPalette.current
                var route by remember { mutableStateOf(raw) }
                val path = route.substringBefore('?').trim('/')
                val id = route.substringAfter('?', "").split('&').firstOrNull { it.startsWith("id=") }?.removePrefix("id=")
                val open: (String) -> Unit = { route = it }
                Column(Modifier.fillMaxSize().background(p.background).statusBarsPadding().navigationBarsPadding()) {
                    val tab = when (path) {
                        "", "(tabs)" -> TabId.NOTES
                        "search" -> TabId.SEARCH
                        "sync" -> TabId.SYNC
                        "settings" -> TabId.SETTINGS
                        else -> null
                    }
                    Box(Modifier.weight(1f)) {
                        when (path) {
                            "editor" -> EditorScreen(store, id)
                            "history" -> HistoryScreen(store, id ?: "")
                            "trash" -> TrashScreen(store)
                            "search" -> SearchScreen(store)
                            "sync" -> SyncScreen(store)
                            "settings" -> SettingsScreen(store)
                            else -> NotesScreen(store, open)
                        }
                    }
                    if (tab != null) TabBar(tab)
                }
            }
        }
    }
}
