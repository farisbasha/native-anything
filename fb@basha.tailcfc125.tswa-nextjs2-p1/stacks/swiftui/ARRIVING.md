---
when: phase=scaffold|port|fix
evidence: examples/streakly-swiftui/Sources/App.swift
---
# SwiftUI: arriving (the port is SwiftUI)

## setup.01 Drive navigation from a route enum with the original's paths
- level: must
- check: G10

Use `NavigationStack(path:)` with a `Route` enum, an `init?(path:)` that parses the original's paths, and one
`.navigationDestination(for: Route.self)` (packs/expo-to-swiftui/mappings/navigation-and-state.md). Read the
launch route with the route helper in the pack's `snippets/`.
Do: `case habit(String)` parsed from `/habit/h1`, as in examples/streakly-swiftui/Sources/App.swift.
Don't: open a screen by tapping through the UI in the capture step.

## setup.02 Set the launch route before the first frame
- level: should
- check: review

Fill the navigation path in the router's `init`, so the screen appears without a push animation. A path set later
animates; wrap it in a `Transaction` with animations disabled.

## setup.03 Register the URL scheme and handle it
- level: must
- check: G10

Add the scheme to `CFBundleURLSchemes` and call your router from `.onOpenURL`, so real links work too. Set
`native.routeMode: "deeplink"` in the config to test them.
Do: `.onOpenURL { router.open($0.absoluteString) }` (examples/streakly-swiftui/Sources/App.swift).
Don't: ship a port whose screens open only from the launch argument.

## setup.04 Store data in the shape the seed writes
- level: must
- check: G9

app.scaffold.02 applies. Keep the original's stored JSON shape in a file the seed can write into the data container.
Do: `Documents/habits.json`, same JSON shape as `habits-app/v1` (examples/streakly-swiftui/MAPPING.md).
Don't: move the data to SwiftData with new field names before the screens pass.

## setup.05 Build with the Release configuration for the proof
- level: should
- check: review

Use `xcodebuild -configuration Release` or an XcodeGen project. The sample's `build.sh` compiles with `swiftc -Onone`
for a fast inner loop; say in `MAPPING.md` which build the proof used.

## setup.06 Use the system font or register bundled fonts
- level: should
- check: review

List bundled fonts under `UIAppFonts` in Info.plist and reference them by name, or use the system font as the
sample does, so both sides draw the same face.
