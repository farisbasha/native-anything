# Fourth sample: todomvc-react-router-v7, one run, NO-GO

Run on 16 December 2026. Pre-registration with the amendment that replaced hangman: [PREREG.md](PREREG.md). Original: [mahito1594/todomvc-react-router-v7](https://github.com/mahito1594/todomvc-react-router-v7) at `ad10150536a148c17f18a13c3e603c545a2fa600` (MIT). Port: [todomvc-expo](../../examples/todomvc-expo) (written against the web capture only, committed before the first Android capture). Checker: exactly as merged in #182; **no checker, adapter, driver or tolerance change** in this run.

Setup: web in headless Chromium 1254 (mobile emulation 384 x 762 dp, 2.8125x, the phone's Roboto and Noto Color Emoji), todos seeded into `localStorage` by [capture-web.mjs](../../examples/todomvc-expo/gate/capture-web.mjs) (the flow format has no "submit a form" action). Port in Expo Go 58 on the SM-A226B, in-app tree source plus screenshot; states todos, active, completed from one Metro build, empty from a second (`EXPO_PUBLIC_RWA_TODOS=0`). Web twice, Android twice. The original was built with `pnpm@9 install --no-frozen-lockfile` (pnpm 11 needs a newer Node than the box has; the lockfile was used as the base). One earlier start of the run was stopped before any capture was kept because the Mac copy of `dist` was older than the merged adapter; `dist` was refreshed and the run done from scratch.

## Result (the verdict run, [compare.txt](compare.txt))

| State | Verdict | Matched | Coverage | Findings |
|---|---|---|---|---|
| empty | FAIL | 3 of 4 | 75 % | 1 missing, every item `position` 22.8-23.1 dp high |
| todos | FAIL | 13 of 15 | 87 % | 2 missing, every item `position` 22-24.5 dp high |
| active | FAIL | 11 of 13 | 85 % | 2 missing, every item `position` |
| completed | FAIL | 10 of 12 | 83 % | 2 missing, every item `position` |

**NO-GO.** C1 fails in all four states. Noise runs (web twice, Android twice) are in the compare call; they did not change a verdict.

## What failed, and whose fault it is

1. **Port defect: no top inset.** Every item sits about 23 dp (the status bar) above its place on the web. The port's root view starts under the status bar; the web viewport starts below it. Fix: pad the root by the safe-area top inset. Port-side, not the checker.
2. **Hidden labels.** "New Todo Input" and "Toggle All Input" are visually hidden `<label>`s that the web tree lists as texts (a 1 x 1 dp and a font-size 0 text); the port names the field with `accessibilityLabel` instead. The web driver lists text no user can see: a driver limit.
3. **Layout frames against ink frames (post-run analysis, found with the offsets removed).** With the 23.1 dp shift applied offline to the Android trees (not a re-capture, not a checker change), positions are within 2.0 dp, but 4 of 4 states still fail on `size`: the web side measures text by drawn ink (a 246 x 31 dp text), while the in-app source reports the layout box of an RN `Text` (247 x 59, padding included) and the comparator does not measure ink for it. This is a **design issue in the in-app source**: its text frames are not comparable with ink-measured web frames. A fix would be to measure ink on the screenshot for those items as the `uiautomator` path does (a checker change, so not allowed in this run).

## Claim

None. The web to Expo showcase stays out of the launch set; the pack stays experimental. The in-app tree source is useful for what it was built for (nested spans, declared colours, link versus button, no screenshot noise) but this run shows it is not yet a drop-in replacement for the `uiautomator` frames. Not measured: iOS, scrolling, adding, editing or deleting a todo, the router.

## After the run: checker fix and re-run (report only, not independent)

Checker fix (PR #218): the neutral tree says where a text is (`textRect`, `capabilities.textBox: 'lines'`): the web driver reports the client rects of the element's own text widened to the CSS line height, the in-app tree reports the lines React Native lays out (`onTextLayout`, through a gate-only wrapper of `Text`) plus the Text's padding and border. When both sides declare it the check compares those and the declared colours; with `uiautomator` it still measures drawn ink. Screen-reader-only text is marked `visuallyHidden` and judged against accessibility labels only. The port is padded by the top inset and names its toggle-all label. The run above stays the verdict run and is not edited. Re-run on 16 Dec, same phone, same original (rebuilt from the same commit), web twice and Android twice, evidence in [rerun](rerun):

| State | Line boxes (default) | Drawn ink (`--text-box ink`) |
|---|---|---|
| empty | PASS, 3 of 3, worst position 0.4 dp, text size 2 % | PASS, 4 % |
| todos | PASS, 13 of 13, 1.2 dp, 3 % | PASS, 12 % |
| active | PASS, 11 of 11, 1.1 dp, 3 % | PASS, 10 % |
| completed | PASS, 10 of 10, 1.1 dp, 2 % | PASS, 9 % |

Noise (12 runs): 0 unmatched items, tolerances stayed at the floor. Ten planted defects plus a removed accessibility label are caught offline on these recorded phone trees (`test/structural-line-box-mutations.test.ts`).

Correction to the post-run analysis above: the "ink against layout" size failure was an artefact of applying the 23.1 dp shift to the trees offline while the screenshots stayed unshifted, so the ink regions were read at the wrong place. With the port fixed (real pixels in the right place) the ink measurement passes too (up to 12 %, floor 15 %). Line boxes are kept because they need no screenshot for text, ignore padding, stretched containers and inputs inside labels (a web `<label>` holds its input, so its element box is 62 dp tall for a 20 dp line of text), and read declared colours, so a screenshot cannot change a text verdict.

Known limits of the line boxes (recorded, not hidden): the Text must be rendered through `react-native`'s `Text` export (a Text from a deep import is not measured and the adapter then declares nothing and the pair falls back to ink); an `onTextLayout` event can report a different measurement pass (the "Clear completed" label inside a pressable reported two lines of 71 dp while its frame is one line of 108 dp; it is owned by its button, so it is not compared as text); line heights come from the CSS `line-height` on the web and from the platform's line height on Android, which agree when the port sets `lineHeight`.

Production bundle (the in-app tree source never ships): [rerun/prod-check.txt](rerun/prod-check.txt), `scripts/rn-tree-prod-check.mjs --control` on this port: the Hermes production export has no marker, the dev export of the same app does.
