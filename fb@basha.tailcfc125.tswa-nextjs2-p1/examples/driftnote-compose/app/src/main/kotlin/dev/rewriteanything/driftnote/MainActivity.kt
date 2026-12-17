package dev.rewriteanything.driftnote

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.foundation.background
import androidx.compose.ui.unit.dp

/** Same routes as the RN app (expo-router): `/`, `/search`, `/sync`, `/settings`, `/editor?id=`, `/history?id=`, `/trash`. */
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val store = Store(applicationContext)
        // `adb shell am start --es RwaRoute "/editor?id=n1"` (the proof harness) or driftnotenative://editor?id=n1
        val raw = intent.getStringExtra("RwaRoute")
            ?: intent.data?.let { "/" + (it.host ?: "") + (it.path ?: "") + (it.query?.let { q -> "?$q" } ?: "") }
            ?: "/"
        setContent {
            val vc = androidx.compose.ui.platform.LocalViewConfiguration.current
            // RN reports the Pressable's own frame; Compose would widen click targets to 48 dp in the accessibility tree
            val vcNoTarget = androidx.compose.runtime.remember(vc) {
                object : androidx.compose.ui.platform.ViewConfiguration by vc {
                    override val minimumTouchTargetSize get() = androidx.compose.ui.unit.DpSize.Zero
                }
            }
            androidx.compose.runtime.CompositionLocalProvider(androidx.compose.ui.platform.LocalViewConfiguration provides vcNoTarget, LocalRNBorderInset provides true, LocalRNRestretch provides true, LocalRNLayoutRules provides RNLayoutRules(floatDp = true /* RN 0.81.5 */, borderStroke = true), LocalRNTextRules provides RNTextRules(linearText = false /* RN 0.81.5 */)) {
            AppTheme(store.themeMode == "dark") {
                val p = LocalPalette.current
                val route by remember { mutableStateOf(raw) }
                val path = route.substringBefore('?').trim('/')
                val id = route.substringAfter('?', "").split('&').firstOrNull { it.startsWith("id=") }?.removePrefix("id=")
                val tab = when (path) {
                    "", "(tabs)" -> TabId.NOTES
                    "search" -> TabId.SEARCH
                    "sync" -> TabId.SYNC
                    "settings" -> TabId.SETTINGS
                    else -> null
                }
                Box(Modifier.fillMaxSize()) {
                    RNView(background = p.background, pad = RNPad(top = rnStatusBarTop())) {
                        when (path) {
                            "editor" -> EditorScreen(store, id)
                            "history" -> HistoryScreen(store, id ?: "")
                            "trash" -> TrashScreen(store)
                            "search" -> SearchScreen(store)
                            "sync" -> SyncScreen(store)
                            "settings" -> SettingsScreen(store)
                            else -> NotesScreen(store)
                        }
                        if (tab != null) TabBar(tab)
                    }
                    if (tab == TabId.NOTES) {
                        // FAB: position absolute, right 20, bottom max(insets.bottom + 20, 24) above the 60 dp tab bar
                        Box(
                            Modifier.align(Alignment.BottomEnd).padding(end = 20.dp, bottom = 60.dp + maxOf(rnNavBarBottom() + 20.dp, 24.dp)).size(56.dp)
                                .shadow(6.dp, CircleShape).background(p.accent, CircleShape).tap("Create note"),
                            contentAlignment = Alignment.Center,
                        ) { RNView(width = 56.dp, height = 56.dp, align = RNAlign.Center, justify = RNJustify.Center) { Feather("plus", 24f, Color.White) } }
                    }
                }
            }
            }
        }
    }
}
