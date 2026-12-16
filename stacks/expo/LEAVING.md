---
when: phase=plan|port|fix
evidence: packs/expo-to-swiftui/mappings/layout-rules.md
---
# Expo and React Native: leaving (the original is React Native)

What React Native gives for free that a port drops unless you keep it. Pack rules for the pair come after these.

## keep.01 Keep column direction and stretched children
- level: must
- check: G16

A `View` is a column with `alignItems: 'stretch'` and `flexShrink: 0`; children fill the cross axis.
Do: give the SwiftUI child `.frame(maxWidth: .infinity, alignment: .leading)`; in Compose use the pack's `RNView`.
Don't: let a header text size to its content (packs/expo-to-swiftui/mappings/layout-rules.md, Box model).

## keep.02 Keep the React Native text line box
- level: must
- check: G16

`lineHeight` fixes the line box and lifts the baseline; paragraphs wrap without avoiding a one-word last line.
Do: draw every `<Text>` with the pack's `RNText` (both packs ship one).
Don't: use the target's default text view and shift it per screen.
Why: wrapping alone took the SwiftUI gate from 91.7% to 97.8% ink.

## keep.03 Keep the safe area as padding of the page
- level: must
- check: G16

React Native pages draw under the status bar and add `insets.top` from `useSafeAreaInsets()` themselves.
Do: SwiftUI `.padding(.top, 8)` for `insets.top + 8`; Compose `rnStatusBarTop() + 8.dp` with `enableEdgeToEdge()`.
Don't: add the inset twice on a target that already starts below the bars.

## keep.04 Keep text styles where React Native puts them
- level: should
- check: review

Text styles inherit only from a parent `<Text>`, never from a `View`. Port a nested `<Text>` as one attributed
string, not as separate views in a row.

## keep.05 Keep font scaling on
- level: should
- check: review

`allowFontScaling` is true by default: port with Dynamic Type or `sp`, capture at the default size, keep `allowFontScaling={false}` texts fixed.

## keep.06 Keep one label per Pressable and layer opacity
- level: should
- check: review

A `Pressable` exposes one element whose label joins its child texts with ", " (packs/expo-to-compose/mappings/layout-rules.md,
Controls). `opacity` on a view with children fades the group: `.compositingGroup().opacity(x)` in SwiftUI.

## keep.07 Keep the route paths
- level: must
- check: G10

Use the paths of expo-router or `linking`, so one route opens both apps (navigation-and-state.md of either pack).
Do: `composable("habit/{id}")` or `Route(path:)` with the original's segments.
Don't: rename `/habit/[id]` to `/details/{id}` in the port.
