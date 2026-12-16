---
when: phase=port|fix, mode=app, area=text|lists|forms
level: should
check: review
evidence: examples/streakly-compose/parity/parity-report.v0.json
---
# React Native -> Jetpack Compose layout rules

Each rule comes from a parity run of the Streakly sample on one device (Samsung Galaxy A22 5G,
Android 13, One UI, 1080x2408 at 450 dpi = 2.8125 px per dp), RN 0.88 / Expo SDK 58, Compose BOM
2024.12.01. Numbers marked **calibrated** were measured on that device; re-check them on others with
`rwa parity`. Run numbers refer to `examples/streakly-compose/parity/` (ink match per run in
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
