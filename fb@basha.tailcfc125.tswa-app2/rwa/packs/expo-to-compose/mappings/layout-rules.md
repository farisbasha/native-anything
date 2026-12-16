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

| React Native | What `RNText` does | Source (React Native 0.88, `ReactAndroid/src/main/java/com/facebook/react/views/text/`) |
|---|---|---|
| `fontSize: 17` | `ceil(sp * density * fontScale)` whole pixels | `TextAttributeProps.setFontSize` |
| the text paint | `TextPaint(ANTI_ALIAS)` plus `isSubpixelText = true` and `isLinearText = true` | `internal/span/CustomStyleSpan.kt` `apply`. Without the two flags a layout uses hinted advances and a 28-character line came out 5 px (1%) narrower: Settings ink 92.7% -> 99.5% |
| line box | `includePad = true`, `setUseLineSpacingFromFallbacks(true)`, break strategy high quality, hyphenation none | `TextLayoutManager.kt` `buildLayout`, `TextAttributeProps` defaults. Emoji and symbol fonts grow the line the same way on both sides, so no special case |
| `lineHeight: 26` | `CustomLineHeightSpan`: half-leading split `ceil` above and `floor` below, first-line top and last-line bottom pulled in | `internal/span/CustomLineHeightSpan.kt` (ported) |
| text width | assigned by the parent: `ceil(width)`; else `min(ceil(desired), floor(maxWidth))` | `TextLayoutManager.kt` `createLayout` |
| `fontWeight: '800'` | `Typeface.create(Typeface.DEFAULT, 800, false)` (API 28+) | `ReactFontManager.TypefaceStyle.apply` |
| `textTransform: 'uppercase'`, `letterSpacing: 0.5` | `text.uppercase()`; `paint.letterSpacing = px / fontSize` | `TextAttributeProps.effectiveLetterSpacing` |
| `fontVariant: ['tabular-nums']` | `fontFeatureSettings = "tnum"` | `ReactTypefaceUtils.parseFontVariant` |
| accessibility | `semantics { text = ... }`: a canvas-drawn text is invisible to uiautomator otherwise | |

## Layout and pixel snapping

Yoga keeps sizes as floats and snaps at the end; Compose rounds every `Dp` to px on its own. At 2.8125 px per
dp, 8 dp is 22.5 px, 18 dp is 50.625 px and 40 dp is 112.5 px: Compose rounds the half pixels the same way every
time and a page drifts 1 to 3 px against React Native, which costs ink on every line of text even though every
element is within 2 dp. `Constraints` only carry ints, so a modifier cannot fix this. The helper that does:
`snippets/RNLayout.kt` (`RNView`).

What Yoga does (facebook/yoga `yoga/algorithm/PixelGrid.cpp`, `roundLayoutResultsToPixelGrid`, read in the React
Native 0.88 tree):

- Layout runs in floats (dp). Rounding happens afterwards, once per node, **relative to the parent**: the
  offset inside the parent is rounded half up (0.0001 tolerance); the size is `round(absRight) - round(absLeft)`
  from the unrounded absolute edges.
- A text node (`YGNodeTypeText`, every `<Text>`) rounds its offset **down** unless it is already whole, and its
  size up. A text with a fractional top therefore sits up to 1 px higher than a box would.
- `alignItems: center` centres with float arithmetic and then snaps like any other offset.

What `RNView` does with that:

| Part | Rule |
|---|---|
| float sizes | children report their float size (px) up through parent data; text leaves report their measured pixel size |
| offsets | `padding + cumulative (size + gap + margin)` in floats; the child is placed at `rnRound(offset)`, or `rnRoundText(offset)` for a text leaf |
| flex | non-flex children first, then `remaining * flex / total` as the assigned main size; `shrink` children get what the others leave |
| list rows that stack measured heights | `snap = true` rounds a node's float size before the parent stacks it (the RN habit list positions each card at the running sum of laid-out heights) |
| insets | `rnPad(top = rnStatusBarTop() + 8.dp)`: RN's `useSafeAreaInsets().top` is a padding of the root, not a system-bar offset |

Evidence (all on the Streakly sample, Samsung Galaxy A22 5G, light mode, no per-screen constants):

| Change | Ink match before -> after (run) |
|---|---|
| `RNView` with float offsets and relative snapping, text via `BasicText` | Settings 90.1 -> 91.1, New 85.8 -> 97.4, Edit 85.0 -> 96.9, Habit 96.4 -> 97.8, Today 97.6 -> 95.6 (p1) |
| margins (`SectionLabel`, field gaps) as margins, text offsets rounded down | New 97.4 -> 98.2, Edit 96.9 -> 98.8, Today 95.6 stays (p2) |
| `RNText` through `StaticLayout`, same flags as RN | Today 95.6 -> 99.7, Habit 97.5 -> 99.2, Settings 91.1 -> 92.7 (p3, p4) |
| `isSubpixelText` / `isLinearText`, `flexShrink`, space-between info rows | Settings 92.7 -> 99.5, Habit 99.2 -> 97.9 -> 99.8 after the info rows (p5) |
| `RNTextInput` (platform `EditText`) instead of `BasicTextField` | New 98.4 -> 98.6 (p6) |

Known limits of `RNView` (they are in the file header too): a child's int size is `round(float size)` and not the
edge difference, so a background can be one pixel taller or shorter than RN's; a row's `stretch` is treated as
`start`; no `flexShrink` except the `shrink` flag, no absolute positioning, no min/max except `minWidth`; the scroll
offset is whole pixels; an `AnimatedVisibility` wrapper between two `RNView`s is a plain Compose layout, so the
children inside it lose snapping while it is open.

Retired (kept here so nobody re-adds them): root `Density(density * 0.9999f)`, `+0.4 dp` above the header,
`8.1 dp` nudges, forced `lineHeight` boxes for emoji. They were device-specific hacks for the missing float layout.

## Controls

| React Native | Jetpack Compose | Why |
|---|---|---|
| `<Switch trackColor={{ true: tint }}>` | `AppCompat` `SwitchCompat` in `AndroidView` (`snippets/RNSwitch.kt`) | RN's Android switch is an AppCompat view. Track on = the tint, opaque; thumb on `#008275`, **measured** from the RN capture: the RN app draws it from its AppCompat accent (`material_deep_teal_500`, `#009688`, as shaded by the thumb drawable) and the same theme gave a white thumb here, so it is set explicitly (white thumb: Settings ink 99.5% -> 96.2%). The off state was never in a first viewport, so it is not measured. Needs an AppCompat theme on the app. |
| `<Pressable>` with child texts | `Modifier.clickable` plus `semantics { contentDescription = "<child texts joined with ', '>" }`, padding applied after the click target | RN exposes one element per Pressable whose label joins its child texts; the child texts stay separate elements too. Without the label the card, the segments, the settings rows and the icon cells were `MISS` frames. With the padding outside the click target the element was 8 dp smaller than RN's. |
| `<TextInput>` | `snippets/RNTextInput.kt` (a platform `EditText`) inside an `RNView` that has the height, padding and background and carries `contentDescription = value or placeholder` | RN's `ReactEditText` is a platform `EditText`; `BasicTextField` drew the glyph edges and the vertical offset a pixel differently (New habit 98.2 -> 98.6). RN's element is the padded field box labelled with the placeholder. |
| small touch targets (40 dp circles) | `LocalViewConfiguration` with `minimumTouchTargetSize = DpSize.Zero` | Compose reports small clickables at 48 dp (47.6 dp seen); RN reports the view's own bounds. |
| Pages kept mounted under a `transparentModal` | nothing to port; the checker drops them | The uiautomator dump of an RN page also lists the Home page below it (front-most page first). `rwa` drops nodes that an earlier full-screen sibling covers. Seen on react-native-screens only. |

## Screens and navigation

- Pushed pages are overlays with a custom header (round back button, centred title, right slot). Port the
  header as a composable; use `statusBarsPadding()` with `enableEdgeToEdge()`.
- System bars: the status bar (65 px) and the navigation bar (135 px) heights come from
  `dumpsys window` (`InsetsSource`), not from uiautomator: One UI keeps them out of the dump. `rwa` masks both.
- The status-bar demo mode did not change the clock or battery on One UI; the bar is masked in the diff.

## Checklist before the first parity run

- Theme tokens ported with the same names and exact hex values.
- `Txt` helper with the rounded font size and RN line box (`snippets/RNText.kt`).
- Every Pressable carries the joined-text label; every text field carries its placeholder label.
- Fixture seeded on both sides; both Release APKs debuggable so `run-as` works.
