plugins {
  id("com.android.application")
  id("org.jetbrains.kotlin.plugin.compose")
}
android {
  compileSdk = 35
  buildFeatures { compose = true }
}
dependencies { implementation("androidx.navigation:navigation-compose:2.8.4") }
