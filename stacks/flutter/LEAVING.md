---
when: phase=plan|port|fix
evidence: test/fixtures/detect/flutter/pubspec.yaml
---
# Flutter: leaving (the original is Flutter)

What Flutter's Material library gives for free that a port drops unless you keep it. No pack covers Flutter yet, so
measure each value in the original's capture.

## keep.01 Keep the colours and text styles the theme resolves
- level: must
- check: G16

A `Text` without a style takes the theme's text style, and widgets take colours from `Theme.of(context).colorScheme`.
`MaterialApp` uses Material 3 unless `useMaterial3: false` is set.
Do: read `theme:` of `MaterialApp`, then port the resolved values (seed colour, roles used, sizes) as constants.
Don't: port the widget code alone and let the target's own default colours and fonts fill the gaps.

## keep.02 Keep the safe area each screen has
- level: must
- check: G16

A `Scaffold` with an `AppBar` starts its body below the status bar. Without an `AppBar`, the body draws under the
status bar unless it is wrapped in `SafeArea`.
Do: check each screen for `AppBar` and `SafeArea` and inset the port the same way.
Don't: add a top inset to every page of the port.

## keep.03 Keep the space around small tap targets
- level: should
- check: review

Material buttons and checkboxes reserve 48 x 48 by default (`MaterialTapTargetSize.padded`), which adds space around
a small button. Read the gap from the capture and keep it as padding.

## keep.04 Keep text scaling
- level: should
- check: review

Text follows the system text size through `MediaQuery.textScalerOf`. Port with Dynamic Type, `sp` or
`allowFontScaling`, and capture both sides at the default size.

## keep.05 Keep the route paths
- level: must
- check: G10

Use the paths of `GoRoute` or the `routes:` map, so one route opens both apps.
Do: `/item/{id}/edit` in the port for `GoRoute(path: 'edit')` under `/item/:id`.
Don't: flatten nested go_router paths into new names.

## keep.06 Keep page transitions out of the comparison
- level: should
- check: review

`MaterialPageRoute` animates each push with the platform's transition. Port the motion if the original has it, and
compare stills taken after the page settles.
