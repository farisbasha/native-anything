---
when: phase=discover
evidence: examples/streakly-swiftui
---
# SwiftUI: discover

> Quotes: copy every `quote` from the file you read in the project you are porting, and give its `file` and `line`. The examples here quote other projects' files: they show the shape, never copy them. `rwa validate` opens each cited file at that line; a quote it cannot find is an invented fact.

One `stacks[]` entry of `.rewrite-anything/discovery.json` per app target (an `@main struct ...: App`).

## run.01 Take the scheme from xcodebuild, not from the folder name
- level: must
- check: G2

Run `xcodebuild -list` in the project folder and pick the app scheme. `build` is
`xcodebuild -scheme <scheme> -configuration Release -destination 'generic/platform=iOS Simulator' build`; `run` is
`xcrun simctl install booted <app>`, then `xcrun simctl launch booted <bundle id>`. A project without Xcode files may
ship its own script.
Do: `"build": {"command": "./build.sh", "evidence": {"file": "build.sh", "quote": "xcrun -sdk iphonesimulator swiftc"}}` for examples/streakly-swiftui.
Don't: guess the scheme or the bundle id; quote `PRODUCT_BUNDLE_IDENTIFIER` or `CFBundleIdentifier`.

## screens.01 Read NavigationStack destinations yourself
- level: must
- check: G1

`rwa inventory` reads React Native only: set `surface.source: "agent"`. A screen is the root view of `WindowGroup`,
each case handled in `.navigationDestination(for:)`, each tab of a `TabView`, and each `.sheet` or `.fullScreenCover`.
Route: the path the app's URL handling accepts, else the case name. Write parameters as `{name}` with a seed sample.
Do: `case .habit(let id): HabitDetailScreen(habitId: id)` (examples/streakly-swiftui/Sources/App.swift) gives
`{"name": "habit", "route": "/habit/{id}", "params": [{"name": "id", "in": "path", "sample": "h1"}]}`.
Don't: give a URL to a `NavigationLink(destination:)` view no link reaches; name it and add an unknown.

## links.01 Record the URL scheme and the code that handles it
- level: must
- check: G2

Read `CFBundleURLSchemes` under `CFBundleURLTypes` in Info.plist (or the target's URL Types) and the `.onOpenURL`
handler. G2 opens the first route with `xcrun simctl openurl booted <scheme>://<route>`.
Do: quote `.onOpenURL { router.open($0.absoluteString) }` (examples/streakly-swiftui/Sources/App.swift).
Don't: assume a screen opens by link when the app has no `.onOpenURL`; add an unknown that blocks scaffold.

## auth.01 Find where the session is created and kept
- level: must
- check: G1

Search `SignInWithAppleButton`, `ASAuthorizationController`, `ASWebAuthenticationSession`, Keychain calls
(`SecItemAdd`) and the `URLSession` request that signs in. Record kind and the login path of the app's API.
Do: quote the `URLRequest` line of the sign-in call.
Don't: record `kind: "none"` because the first screen shows no form.

## seed.01 Record the store each screen reads
- level: must
- check: G1

app.discover.02 applies. Look for SwiftData (`ModelContainer`, `@Model`), Core Data, `UserDefaults` and files in
Documents. The app's files live in `xcrun simctl get_app_container booted <bundle id> data`.
Do: quote `import SwiftData` (test/fixtures/detect/swiftui/Habits/Store.swift) and the container setup.
Don't: invent a seed script; no seed is a blocking unknown.

Finish: `rwa validate .rewrite-anything/discovery.json` (no `error`), then `rwa start --check`.
