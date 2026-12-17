plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "dev.rewriteanything.minimaltodo"
    compileSdk = 35
    buildToolsVersion = "35.0.0"

    defaultConfig {
        applicationId = "dev.rewriteanything.minimaltodo.compose"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
        // planted defects for the proof (PREREG.md): RWA_DEFECT=<id> ./build.sh; empty = the faithful build
        buildConfigField("String", "RWA_DEFECT", "\"${project.findProperty("rwaDefect") ?: ""}\"")
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            // Debug-signed so it installs with adb. Debuggable so `adb shell run-as` can seed the
            // same fixture into both apps (see seed/seed.mjs); the pixels do not change.
            isDebuggable = true
            signingConfig = signingConfigs.getByName("debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    buildFeatures {
        compose = true
        buildConfig = true
    }
}

dependencies {
    val bom = platform("androidx.compose:compose-bom:2024.12.01")
    implementation(bom)
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-text")
}
