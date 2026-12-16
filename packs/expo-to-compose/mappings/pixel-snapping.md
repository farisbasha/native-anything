---
when: phase=port|fix, mode=app
level: should
check: review
evidence: examples/streakly-compose/parity/parity-report.v0.json
---
# React Native to Jetpack Compose: layout and pixel snapping

How Yoga's float layout and pixel rounding map to Compose, measured on the Streakly sample.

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

| id | Part | Rule |
|---|---|---|
| layout.01 | float sizes | children report their float size (px) up through parent data; text leaves report their measured pixel size |
| layout.02 | offsets | `padding + cumulative (size + gap + margin)` in floats; the child is placed at `rnRound(offset)`, or `rnRoundText(offset)` for a text leaf |
| layout.03 | flex | non-flex children first, then `remaining * flex / total` as the assigned main size; `shrink` children get what the others leave |
| layout.04 | list rows that stack measured heights | `snap = true` rounds a node's float size before the parent stacks it (the RN habit list positions each card at the running sum of laid-out heights) |
| layout.05 | insets | `rnPad(top = rnStatusBarTop() + 8.dp)`: RN's `useSafeAreaInsets().top` is a padding of the root, not a system-bar offset |

Evidence (all on the Streakly sample, Samsung Galaxy A22 5G, light mode, no per-screen constants):

| id | Change | Ink match before -> after (run) |
|---|---|---|
| layout.06 | `RNView` with float offsets and relative snapping, text via `BasicText` | Settings 90.1 -> 91.1, New 85.8 -> 97.4, Edit 85.0 -> 96.9, Habit 96.4 -> 97.8, Today 97.6 -> 95.6 (p1) |
| layout.07 | margins (`SectionLabel`, field gaps) as margins, text offsets rounded down | New 97.4 -> 98.2, Edit 96.9 -> 98.8, Today 95.6 stays (p2) |
| layout.08 | `RNText` through `StaticLayout`, same flags as RN | Today 95.6 -> 99.7, Habit 97.5 -> 99.2, Settings 91.1 -> 92.7 (p3, p4) |
| layout.09 | `isSubpixelText` / `isLinearText`, `flexShrink`, space-between info rows | Settings 92.7 -> 99.5, Habit 99.2 -> 97.9 -> 99.8 after the info rows (p5) |
| layout.10 | `RNTextInput` (platform `EditText`) instead of `BasicTextField` | New 98.4 -> 98.6 (p6) |

Known limits of `RNView` (they are in the file header too): a child's int size is `round(float size)` and not the
edge difference, so a background can be one pixel taller or shorter than RN's; a row's `stretch` is treated as
`start`; no `flexShrink` except the `shrink` flag, no absolute positioning, no min/max except `minWidth`; the scroll
offset is whole pixels; an `AnimatedVisibility` wrapper between two `RNView`s is a plain Compose layout, so the
children inside it lose snapping while it is open.

Retired (kept here so nobody re-adds them): root `Density(density * 0.9999f)`, `+0.4 dp` above the header,
`8.1 dp` nudges, forced `lineHeight` boxes for emoji. They were device-specific hacks for the missing float layout.
