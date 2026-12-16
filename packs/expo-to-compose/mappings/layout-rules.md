---
when: phase=port|fix, mode=app, area=text|lists|forms
level: should
check: review
evidence: examples/streakly-compose/proof/proof-report.v0.json
---
# React Native -> Jetpack Compose layout rules

Each rule comes from a proof run of the Streakly sample on one device (Samsung Galaxy A22 5G,
Android 13, One UI, 1080x2408 at 450 dpi = 2.8125 px per dp), RN 0.88 / Expo SDK 58, Compose BOM
2024.12.01. Numbers marked **calibrated** were measured on that device; re-check them on others with
`rwa prove`. Run numbers refer to `examples/streakly-compose/proof/` (ink match per run in
[MAPPING.md](../../../examples/streakly-compose/MAPPING.md)).

## Text

Port every `<Text>` with `snippets/RNText.kt`. It does not use `BasicText`: it calls `StaticLayout` the way
React Native does and draws the layout on the canvas. That removes every text calibration the first version of
this pack needed (line boxes, font-padding switches, emoji exceptions).

| id | React Native | What `RNText` does | Source (React Native 0.88, `ReactAndroid/src/main/java/com/facebook/react/views/text/`) |
|---|---|---|---|
| text.01 | `fontSize: 17` | `ceil(sp * density * fontScale)` whole pixels | `TextAttributeProps.setFontSize` |
| text.02 | the text paint | `TextPaint(ANTI_ALIAS)` plus `isSubpixelText = true` and `isLinearText = true` | `internal/span/CustomStyleSpan.kt` `apply`. Without the two flags a layout uses hinted advances and a 28-character line came out 5 px (1%) narrower: Settings ink 92.7% -> 99.5% |
| text.03 | line box | `includePad = true`, `setUseLineSpacingFromFallbacks(true)`, break strategy high quality, hyphenation none | `TextLayoutManager.kt` `buildLayout`, `TextAttributeProps` defaults. Emoji and symbol fonts grow the line the same way on both sides, so no special case |
| text.04 | `lineHeight: 26` | `CustomLineHeightSpan`: half-leading split `ceil` above and `floor` below, first-line top and last-line bottom pulled in | `internal/span/CustomLineHeightSpan.kt` (ported) |
| text.05 | text width | assigned by the parent: `ceil(width)`; else `min(ceil(desired), floor(maxWidth))` | `TextLayoutManager.kt` `createLayout` |
| text.06 | `fontWeight: '800'` | `Typeface.create(Typeface.DEFAULT, 800, false)` (API 28+) | `ReactFontManager.TypefaceStyle.apply` |
| text.07 | `textTransform: 'uppercase'`, `letterSpacing: 0.5` | `text.uppercase()`; `paint.letterSpacing = px / fontSize` | `TextAttributeProps.effectiveLetterSpacing` |
| text.08 | `fontVariant: ['tabular-nums']` | `fontFeatureSettings = "tnum"` | `ReactTypefaceUtils.parseFontVariant` |
| text.09 | accessibility | `semantics { text = ... }`: a canvas-drawn text is invisible to uiautomator otherwise | |

### Text rules depend on the React Native version

Rules text.02, text.05 and text.06 above were read from React Native 0.88 (Streakly). Driftnote is React Native 0.81.5 and differs; the port selects the rules per app: `LocalRNTextRules` and `fontFamily` for text, `LocalRNLayoutRules` (`RNLayoutRules(floatDp, textTolerance, borderStroke)`) for layout. The default of each is the Streakly (0.88) behaviour; provide the 0.81 values once at the root.

| id | React Native 0.81.5 | What `RNText` does | Evidence |
|---|---|---|---|
| text.10 | the text paint | `isSubpixelText = true`, `isLinearText = false` (`RNTextRules(linearText = false)`) | 0.81.5 `CustomStyleSpan` sets only the subpixel flag and draws through `ReactTextView` (`enablePreparedTextLayout` is off). With linear text on, Driftnote Notes scored 91.8% ink on the hosted emulator, with it off 99.3% (same screen, same code otherwise). Streakly (0.88) keeps the default `true` |
| text.11 | `fontFamily: 'sans-serif-medium'`, `fontWeight: '700'` | `Typeface.create(family, if (weight >= 700) BOLD else NORMAL)` (`RNText(fontFamily = ...)`): the numeric weight is never applied | 0.81.5 `ReactFontManager.getTypeface` builds a named family with the nearest of NORMAL and BOLD. Weights below 700 draw at the family base (500), 700 and up at base + 300 (800). Using weight 600 or 700 numerically made every title one weight too light or heavy: Trash 89.1% -> 96.2% with this rule |
| text.12 | cards stacked in a list, each with a fractional height | do not `snap` the card heights (`RNView(snap = false)`) | Yoga accumulates the float tops (868, 1151.75, 1432.5, 1716.25, 2000 px on Driftnote Search); rounding each card height before stacking drifted a pixel per card. Search 94.8% -> 99.4%. The same on Trash: its two cards use `snap = true` in the first port and the second card sat 1 px low (749 px, RN 748) |
| text.13 | layout values | `RNLayoutRules(floatDp = true)`: keep margins, padding, gaps and text sizes as float dp and scale to pixels only when rounding (`rnPx`, `dp.toDouble() * density`); a text offset snaps to a whole pixel within 0.0001 and otherwise rounds down, a box rounds half up with 0.0001 (Yoga's `inexactEquals`) | Yoga stores float32 dp. An earlier version of this rule said a text offset floors with no tolerance; that only compensated the extra wrapper view of text.15 and left the Trash date 1 px high (140.2 dp, React Native 140.6: its offset is 6.99999 px, Yoga reads 7). Replaying the Trash tree through Yoga 3.2 with the measured text sizes reproduces React Native's frames exactly with this rule and the next one, and the old Compose frames exactly without them |
| text.14 | `borderWidth: 1` | a stroke of the exact width (1 dp = 2.625 px, anti-aliased), not `Modifier.border` | `Modifier.border` draws `ceil(width)` = 3 px |
| text.15 | a card whose children RN lays out directly in the card | build the same tree: `CardBox { header; body; hairline; footer }`, no inner `RNView { }` wrapper | Yoga rounds each node's offset once, relative to its parent (`PixelGrid.cpp`). A wrapper rounds the same distance twice: Trash footer 1 px low (button top 558 px, RN 557). All three Trash fixes together (text.12, text.13, text.15): 97.54% -> 99.97% ink, run 49910156763 on the hosted emulator (Streakly 5 of 5 unchanged, run 49910162502) |
