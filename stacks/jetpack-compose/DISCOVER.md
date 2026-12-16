---
when: phase=discover
evidence: test/fixtures/detect/android-compose
---
# Jetpack Compose: discover

> Quotes: copy every `quote` from the file you read in the project you are porting, and give its `file` and `line`. The examples here quote other projects' files: they show the shape, never copy them. `rwa validate` opens each cited file at that line; a quote it cannot find is an invented fact.

One `stacks[]` entry of `.rewrite-anything/discovery.json` per Android application module (`com.android.application`).

## run.01 Take build from the Gradle wrapper and run from the launcher activity
- level: must
- check: G2

`build` is `./gradlew assembleDebug` or `assembleRelease` in the project root; the APK lands in
`app/build/outputs/apk/<variant>/`. `run` is `adb install -r <apk>`, then `adb shell am start -n <package>/<activity>`
with the activity whose intent filter has `MAIN` and `LAUNCHER`. Take the package from `applicationId`.
Do: `"build": {"command": "./build.sh", "evidence": {"file": "build.sh", "quote": "./gradlew assembleRelease -q"}}` for examples/streakly-compose.
Don't: rely on an Android Studio run configuration; the proof needs a shell command.

## screens.01 Read the NavHost yourself
- level: must
- check: G1

`rwa inventory` reads React Native only: set `surface.source: "agent"`. Each `composable("route")` inside a `NavHost`
is a screen, and so is each `dialog(...)`; nested `navigation(...)` graphs add their own. With type-safe routes
(`composable<Profile>`), name the screen after the `@Serializable` class and quote it. Write `{id}` arguments with a seed sample.
Do: `composable("home")` (test/fixtures/detect/android-compose/app/src/main/java/com/example/Nav.kt) gives
`{"name": "home", "route": "home"}`; `composable("habit/{id}")` gives `habit/{id}` with `params` sample `h1`.
Don't: list screens a bottom sheet or tab switches by state as routes; name them and add an unknown.

## links.01 Record the intent filter and deep links
- level: must
- check: G2

Read the `VIEW` intent filter with `BROWSABLE` and `<data android:scheme=...>` in `AndroidManifest.xml`, and any
`navDeepLink { uriPattern = ... }` on a `composable`. G2 opens the first route with
`adb shell am start -a android.intent.action.VIEW -d <scheme>://<route> <package>`.
Do: quote `<data android:scheme="habitsapp" />` (examples/streakly-compose/app/src/main/AndroidManifest.xml).
Don't: assume a `composable` route opens by link without a `navDeepLink` or code that reads `intent.data`.

## auth.01 Find the sign-in call and where the token is kept
- level: must
- check: G1

Search Credential Manager, Firebase Auth, a Retrofit `@POST` login method, and `DataStore` or `EncryptedSharedPreferences`
writes of a token. Record kind, header and the login path of the app's API.
Do: quote the `@POST` line of the login method in the API interface.
Don't: record `kind: "none"` because the start destination shows no form.

## seed.01 Record the store each screen reads
- level: must
- check: G1

app.discover.02 applies. Look for Room (`@Database`), DataStore, `SharedPreferences` and files in `filesDir`. A seed
writes them with `adb shell run-as <package>`, which needs a debuggable build. Record `buildConfigField` names in `env`.
Do: quote the `Room.databaseBuilder` call with its file name.
Don't: invent a seed script; no seed is a blocking unknown.

Finish: `rwa validate .rewrite-anything/discovery.json` (no `error`), then `rwa start --check`.
