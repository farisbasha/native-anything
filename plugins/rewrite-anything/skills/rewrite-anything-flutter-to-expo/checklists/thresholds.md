# What pass means

A screen passes when all of these hold (the same defaults as the iOS packs; `thresholds` in the
config can only be made stricter by convention; loosening them must be explained on the board):

1. **Ink match >= 98.5%.** Ink pixels are pixels that are not a flat surface colour in either
   image (the config's `flats`: the app's background and card tokens). The status bar and
   the navigation bar are masked; their heights in dp are read from the device (system UI nodes
   in the uiautomator dump), or set `statusBarPt` and `homeIndicatorPt` (dp on Android).
2. **No solid diff cluster over 150 px².** Solid = counted diff pixels whose whole 3x3
   neighbourhood also differs, so sub-pixel edge slivers do not count but a missing or moved
   element does. On a 450 dpi screen 150 px² is a square about 4.3 dp wide.
3. **Every labelled element of the Flutter original is found** in the native accessibility tree (same label).
4. **Each element within 2 dp** on x, y and height. Text-box rule: when one side reports a stretched box and the other the
   text box, a box inside the stretched one with the same origin (or centre, or trailing edge for centred / right-aligned
   text) and height passes.

`close` = ink >= 96.5% and at least 80% of elements within 2 dp. `candidate` = pixels pass,
frames not read yet. `fail` = everything else.

## Where the numbers come from

The thresholds were set by the iOS step-0 gate (see `packs/expo-to-swiftui/checklists/thresholds.md`)
and are unchanged here, so one report format and one verdict rule cover both platforms. The Android
numbers measured with this pack are in [`proof/README.md`](../proof/README.md).

These numbers come from light-mode screens with system fonts. Image-heavy or dark screens may
need their own flats; say so on the board.
