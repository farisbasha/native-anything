---
when: phase=scaffold|port|fix
evidence: examples/streakly-compose
---
# Jetpack Compose: arriving (the port is Compose)

## setup.01 Give every original route a composable with the same path
- level: must
- check: G10

Use one `NavHost` and one `composable(route)` per original route, arguments as `{id}`
(packs/expo-to-compose/mappings/navigation-and-state.md). Start on the home route, then navigate, so back works.
Do: `composable("habit/{id}", arguments = listOf(navArgument("id") { type = NavType.StringType }))`.
Don't: switch screens with a `when` on local state; no route opens them.

## setup.02 Read the launch route and the VIEW intent
- level: must
- check: G10

Read the route extra with the route helper in the pack's `snippets/`, and add a `VIEW` intent filter for the scheme so
real links work too. A link's host is the first path segment: join host and path before you navigate.
Do: `<data android:scheme="habitsapp" />` (examples/streakly-compose/app/src/main/AndroidManifest.xml).
Don't: open a screen by tapping through the UI in the capture step.

## setup.03 Make the release build debuggable for the seed
- level: must
- check: G9

app.scaffold.02 applies. The seed writes app data with `adb shell run-as`, which needs a debuggable APK. Sign it with
the debug key so `adb install` takes it.
Do: `isDebuggable = true` and `signingConfig = signingConfigs.getByName("debug")` in `release` (examples/streakly-compose/app/build.gradle.kts).
Don't: give the port a new storage shape; keep the original's JSON so one fixture feeds both.

## setup.04 Build the release APK the config names
- level: must
- check: G8

Build with `./gradlew assembleRelease` and point `native.app` at the APK.
Do: `"app": "app/build/outputs/apk/release/app-release.apk"` (examples/streakly-compose/rewrite-anything.config.json).
Don't: prove the port's debug APK against the original's release build; use the same build type on both sides.

## setup.05 Draw the start destination without a transition
- level: should
- check: review

Set `enterTransition = { EnterTransition.None }` on the start destination; captures wait for a settled frame after a push.

## setup.06 Use the system font or bundle the original's fonts
- level: should
- check: review

Use `FontFamily.Default` when the original uses the system font, else put the original's font files in `res/font`
and load them before the first frame.
