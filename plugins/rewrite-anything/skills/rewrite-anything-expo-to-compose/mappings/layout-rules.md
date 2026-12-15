# React Native -> Jetpack Compose layout rules

Each rule comes from a parity run of the Streakly sample on one device (Samsung Galaxy A22 5G,
Android 13, One UI, 1080x2408 at 450 dpi = 2.8125 px per dp), RN 0.88 / Expo SDK 58, Compose BOM
2024.12.01. Numbers marked **calibrated** were measured on that device; re-check them on others with
`rwa parity`. Run numbers refer to `examples/streakly-compose/parity/` (ink match per run in
[MAPPING.md](../../../examples/streakly-compose/MAPPING.md)).

## Text

| React Native | Jetpack Compose | Why |
|---|---|---|
| `fontSize: 17` | font size `ceil(17 * density * fontScale)` px, converted back to sp | RN rounds the font size up to a whole pixel (`ceil(toPixelFromSP)`). Plain `17.sp` gave text boxes 1 to 2 px shorter than RN (13 sp: 49 px against 51 px), so every row below moved up. With the rounded size the boxes match (frame height delta 0.0 dp on all texts of Settings and Today). |
| a text line box (no `lineHeight`) | `lineHeight` = `fontMetricsInt.bottom - top` of the same typeface and rounded size, `includeFontPadding = false` | `snippets/RNText.kt`. RN draws with font padding in whole pixels. |
| `lineHeight: 26` | exact line box `ceil(26 * density)` px and `Modifier.height` of the same value | RN boxes are exact. Compose grew the glyph buttons (`‹`, `+`, gear, check) to 33 to 38 dp before the height was forced. |
| emoji and symbol glyphs | natural line (`includeFontPadding = true`), at least the font's line box | Fallback fonts grow the line in RN too. Forcing the Roboto line box shrank them. |
| `fontWeight: '800'` / `'700'` / `'600'` | `FontWeight(800)` etc. | Same system font and weights on both sides (RN `Typeface.create(DEFAULT, weight, false)` on API 28+). Do not pass weight 400 for glyph buttons: RN's `Txt` default is 600. |
| `textTransform: 'uppercase'`, `letterSpacing: 0.5` | `text.uppercase()` and `letterSpacing = 0.5.sp` | The date line on Today was a `MISS` frame (lowercase) until both were set. |
| `fontVariant: ['tabular-nums']` | `fontFeatureSettings = "tnum"` | |

## Pixel snapping (the drift trap)

RN (Yoga) snaps every absolute edge to the pixel grid, so a stack of `x.5` px sizes alternates up and
down. Compose rounds each size on its own and, at 2.8125 px per dp, drifts: 8 dp is 22.5 px, 40 dp is
112.5 px, 88 dp is 247.5 px. After a few paddings the Compose page sat 3 to 6 px low, which costs
ink on every text line even though every element is within 2 dp.

| Change | Result (ink match, first number before) |
|---|---|
| Provide `Density(density * 0.9999f)` at the root, so `x.5` px rounds down **calibrated** | Today 86.6% -> 97.6%, Settings 77.9% -> 83.3%, New 67.4% -> 75.9%, Habit 88.3% -> 91.2% (run 6 -> 7) |
| Plus 0.4 dp more padding above the header row (the status bar inset is 65 px, RN's rounded position is 88 px) **calibrated** | Settings 83.3% -> 90.1%, New 75.9% -> 85.8%, Habit 91.2% -> 96.4%, Today unchanged (run 7 -> 9) |
| Nudge every 8 dp padding to 8.1 dp and card padding to 18.1 dp (always round up) | Worse: Today 97.6% -> 85.7%, New 75.9% -> 72.7% (run 7 -> 8). Reverted. |

These are device-specific hacks, not rules: a different density needs different values. The honest
limit is that Compose cannot snap absolute edges the way Yoga does; the remaining 1 to 2 px of drift on
long pages is why Settings, New habit and Edit habit stay below the pass line.

## Controls

| React Native | Jetpack Compose | Why |
|---|---|---|
| `<Switch trackColor={{ true: tint }}>` | `AppCompat` `SwitchCompat` in `AndroidView` (`snippets/RNSwitch.kt`) | RN's Android switch is an AppCompat view. Track on = the tint, opaque; thumb on measured as `#008275` in the RN capture **calibrated** (the off state was never in a first viewport, so it is not measured). Needs an AppCompat theme on the app. |
| `<Pressable>` with child texts | `Modifier.clickable` plus `semantics { contentDescription = "<child texts joined with ', '>" }`, padding applied after the click target | RN exposes one element per Pressable whose label joins its child texts; the child texts stay separate elements too. Without the label the card, the segments, the settings rows and the icon cells were `MISS` frames. With the padding outside the click target the element was 8 dp smaller than RN's. |
| `<TextInput>` | `BasicTextField` whose box carries `contentDescription = value or placeholder`, and the placeholder text `clearAndSetSemantics {}` | RN's element is the padded field box labelled with the placeholder; Compose exposed only the inner text (x 52 dp against 34 dp). |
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
