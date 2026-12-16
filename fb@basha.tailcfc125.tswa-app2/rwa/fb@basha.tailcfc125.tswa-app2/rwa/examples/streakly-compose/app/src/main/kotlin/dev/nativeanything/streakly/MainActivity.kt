package dev.nativeanything.streakly

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedContentTransitionScope
import androidx.compose.animation.EnterTransition
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.foundation.background
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Modifier
import androidx.navigation.NavBackStackEntry
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument

/** Same routes as the RN app (expo-router): `/`, `/new`, `/settings`, `/habit/<id>`, `/edit/<id>`. */
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val store = Store(applicationContext)
        // `adb shell am start --es NativeAnyRoute /habit/h1` (the parity harness) or habitsapp://habit/h1
        val route = intent.getStringExtra("NativeAnyRoute") ?: intent.data?.let { "/" + (it.host ?: "") + (it.path ?: "") }
        setContent {
            val dark = when (store.themePref) {
                "dark" -> true
                "light" -> false
                else -> isSystemInDarkTheme()
            }
            AppTheme(dark) {
                val nav = rememberNavController()
                val slide = 280
                fun AnimatedContentTransitionScope<NavBackStackEntry>.enter() =
                    slideInHorizontally(timing(slide)) { it }
                fun AnimatedContentTransitionScope<NavBackStackEntry>.pop() =
                    slideOutHorizontally(timing(slide)) { it }
                NavHost(
                    nav,
                    startDestination = "today",
                    modifier = Modifier.fillMaxSize().background(LocalPalette.current.background),
                    enterTransition = { enter() },
                    exitTransition = { ExitTransition.None },
                    popEnterTransition = { EnterTransition.None },
                    popExitTransition = { pop() },
                ) {
                    composable("today", enterTransition = { EnterTransition.None }) { TodayScreen(store, nav) }
                    composable("settings") { SettingsScreen(store, nav) }
                    composable("new") { HabitEditorScreen(store, nav, null) }
                    composable("habit/{id}", listOf(navArgument("id") { type = NavType.StringType })) {
                        HabitDetailScreen(store, nav, it.arguments?.getString("id").orEmpty())
                    }
                    composable("edit/{id}", listOf(navArgument("id") { type = NavType.StringType })) {
                        HabitEditorScreen(store, nav, it.arguments?.getString("id"))
                    }
                }
                LaunchedEffect(Unit) {
                    val r = route?.trim('/') ?: ""
                    if (r.isNotEmpty()) nav.navigate(r)
                }
            }
        }
    }
}
