---
when: phase=plan|port|fix
evidence: packs/expo-to-swiftui/mappings/layout-rules.md
---
# SwiftUI: leaving (the original is SwiftUI)

What SwiftUI gives for free that a port drops unless you keep it. Read packs/expo-to-swiftui/mappings in reverse.

## keep.01 Keep the default spacing between stacked views
- level: must
- check: G16

`VStack` and `HStack` without a `spacing:` argument put a system default gap between children; React Native and
Compose put none.
Do: measure the gap in the original's capture and write it as `gap` (or `Arrangement.spacedBy`).
Don't: port `VStack { a; b }` as a column with no gap.

## keep.02 Keep size-to-content and centred children
- level: must
- check: G16

SwiftUI views take their content size, and `VStack` centres children unless `alignment:` is set.
Do: `alignItems: 'center'` on the React Native column for a `VStack` with the default alignment.
Don't: let the port stretch children across the column (React Native's default).

## keep.03 Keep the safe area
- level: should
- check: review

Content stays inside the safe area unless the view calls `.ignoresSafeArea()`. Inset the port the same way, and keep
the backgrounds that do ignore it.

## keep.04 Keep Dynamic Type
- level: should
- check: review

Text styles such as `.body` and `.headline` scale with the system text size; `.font(.system(size:))` does not. Keep
the same split in the port and capture both sides at the default size.

## keep.05 Keep how Text wraps
- level: should
- check: review

SwiftUI `Text` avoids a one-word last line; React Native does not. Expect different wraps on long paragraphs and write
them down rather than adding line breaks.

## keep.06 Keep the navigation bar
- level: should
- check: review

`.navigationTitle` in a `NavigationStack` draws a large title on the root and an inline title on pushed views, with a
system back button. Port that header unless the original hides it with `.toolbar(.hidden, for: .navigationBar)`.

## keep.07 Keep the route paths
- level: must
- check: G10

Use the paths the original's `.onOpenURL` accepts, so one route opens both apps.
Do: `/habit/{id}` in the port for the original's `habit/<id>` link.
Don't: rename routes after the port's screen files.
