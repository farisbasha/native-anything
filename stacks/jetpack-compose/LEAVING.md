---
when: phase=plan|port|fix
evidence: packs/expo-to-compose/mappings/layout-rules.md
---
# Jetpack Compose: leaving (the original is Compose)

What Compose and Material 3 give for free that a port drops unless you keep it. Read packs/expo-to-compose in reverse.

## keep.01 Keep the 48 dp touch target around small controls
- level: must
- check: G16

Material 3 clickable components grow to 48 dp (`minimumInteractiveComponentSize`), and the space shows in the layout
and in the element frames (packs/expo-to-compose/mappings/layout-rules.md, Controls: 47.6 dp seen).
Do: measure the box in the original's capture and give the port the same padding around a 40 dp icon button.
Don't: port only the visible 40 dp circle.

## keep.02 Keep the text style a bare Text gets
- level: must
- check: G16

`Text` without a style takes `LocalTextStyle`, which `MaterialTheme` sets to `typography.bodyLarge`.
Do: read the theme's `Typography` and port the resolved size, line height and letter spacing.
Don't: port a bare `Text` with the target's default font size.

## keep.03 Keep the insets each screen applies
- level: must
- check: G16

`Scaffold` hands `innerPadding` to its content; with `enableEdgeToEdge()` content draws behind the system bars unless
a screen applies `statusBarsPadding()` or the padding.
Do: check each screen for `innerPadding`, `statusBarsPadding()` and `windowInsetsPadding` and inset the port the same.
Don't: add a top inset to every page of the port.

## keep.04 Keep sizes in sp and dp apart
- level: should
- check: review

`sp` follows the system font scale and `dp` does not: port `sp` text as scaling text, capture at the default scale.

## keep.05 Keep wrapped, start-aligned children
- level: should
- check: review

`Row` and `Column` wrap children, align them to the start, and add no gap without `Arrangement.spacedBy`: in React Native, `alignItems: 'flex-start'`.

## keep.06 Keep the colour scheme the capture used
- level: should
- check: review

A theme with `dynamicLightColorScheme` takes colours from the wallpaper on Android 12 and later. Record which scheme
the original's capture shows, and port those colours as constants.

## keep.07 Keep the route paths
- level: must
- check: G10

Use the original's route strings, so one route opens both apps.
Do: `/habit/{id}` in the port for `composable("habit/{id}")`.
Don't: rename routes after the port's screen files.
