# Port log: StayNest to Expo

## Files read

The pack (`packs/react-web-to-expo`): `SKILL.md`, `AGENTS.md`, `pack.yaml`, `checklists/pre-port.md`, `per-unit.md`, `fidelity.md`,
`done-when.md`, every file in `mappings/`, `snippets/README.md`, `snippets/determinism.ts`, `snippets/rwa-rn-tree.ts`,
`snippets/web-outline.mjs`, `snippets/capture-android.mjs`, `proof/platform/date-width.txt`, `select-width.txt`, `ua-controls.txt`,
`proof/staynest/PREREG.md`, `SEARCH.md`, `flow.json`.

The repository, for how the launch and the capture work: `.github/workflows/port-launch.yml`, `scripts/expo-dev-proof.sh`,
`docs/rn-tree.md`, `src/modes/app/drivers/web/capture.ts` (the random seed and the clock), `src/modes/app/drivers/android/launch-check.ts`,
`flow-target.ts`; the Expo SDK versions only in `examples/nextjs-realworld-expo/package.json`, `app.json`, `tsconfig.json` (not its code).

The original (`s12/src`): `index.html`, `package.json`, `LICENSE`, `src/main.jsx`, `App.jsx`, `config.js`, `storage.js`, `auth.jsx`,
`toast.jsx`, `theme.jsx`, `store.jsx`, `data.js`, `base.css`, `app.css`, `components/Layout.jsx`, `ui.jsx`, `HotelCard.jsx`, every page in
`pages/`.

Reference captures (`s12/web-ref`), for structure only (which element is a text, a button, a field; the order; which names are empty):
the outlines of all 15 states; the screenshots `login.png`, `explore.png`, `insights.png`. No number was taken from them.

Registry pages (through a fetch agent): Expo SDK 58 `bundledNativeModules.json` for the versions of expo-font, expo-linear-gradient,
react-native-svg, async-storage, expo-router, expo-linking, expo-constants, expo-status-bar, safe-area-context, screens;
`lucide-react-native` (version, peer range, licence ISC plus MIT for the Feather part); `@expo-google-fonts/plus-jakarta-sans` (version,
licence MIT and OFL-1.1, export names).

## Commands run

```
node dist/src/cli.js pack check packs/react-web-to-expo
  ok react-web-to-expo experimental 0 error(s), 11 warning(s)
  1 pack(s) checked: all good
cmp packs/react-web-to-expo/snippets/rwa-rn-tree.ts packs/react-web-to-expo/examples/staynest-expo/src/rwa-rn-tree.ts   (same)
git add / git commit (plain messages)
/Users/basha/rwa-local/expogate7/s12/fbcheck.sh export     (commit 51a92c1c)
  one tsc error: Layout.tsx, a ScrollView ref type; EXPORT-OK
/Users/basha/rwa-local/expogate7/s12/fbcheck.sh export     (after removing the unused ref)
  TSC-OK
  EXPORT-OK
/Users/basha/rwa-local/expogate7/s12/fbcheck.sh            (after the badge change) TSC-OK
/Users/basha/rwa-local/expogate7/s12/launch.sh             run 50455241100: routes 9/9 open, states 15/15 reached
/Users/basha/rwa-local/expogate7/s12/fbcheck.sh export     (commit ab1472d4, after the range fix) TSC-OK, EXPORT-OK
node dist/src/cli.js agents sync                           (wrote the plugin copies of proof/staynest/ci.json and LAUNCH.md)
node dist/src/cli.js pack check packs/react-web-to-expo    (after the sync)
  FAIL react-web-to-expo experimental 1 error(s), 10 warning(s)
  error pack is 5.1 MB; the cap is 5 MB
```

The pack was 4.8 MB before the port; this port adds 284,083 bytes (the byte copy of `rwa-rn-tree.ts` is 48,859 of them). Getting
under the cap would mean removing about 85 KB from other examples or changing the cap, and neither is the port's to change; left for a
maintainer.

No `npm install`, `tsc` or `expo export` on this Mac; no emulator.

## Pack rules applied

- pre-port.05, pre-port.08: safe-area insets as padding on the root frame.
- pre-port.07: web-only features written in `MAPPING.md` ("Out of scope").
- routing.01, .03, .06, .09, .10, .11, .12, .13: routes as files, a `(shell)` group with the layout, redirects, `Stack` without header
  or animation, forward navigation with `router`, screens outside `src/app`.
- a11y.01 to a11y.03, a11y.07, a11y.09, a11y.10: buttons and links with roles and the web names, headers, no state on the active nav
  link, the closed sidebar kept mounted off screen.
- stack.02, .03, .05, .08, .09, .10: rows and columns from the CSS, wraps, gaps; one ScrollView per page; dialogs centred in an
  overlay; the top bar outside the scroll.
- layout.02, .03, .04, .05, .07: dp numbers from rem and em, line heights, weights, elevation, gap.
- text.02, .03, .04, .07, .08, .11, .12, .13, .14: inline runs as nested Text, flex children as separate Text, text-transform kept as
  a style, letter spacing, the inline badge as a nested Text, emoji kept in titles.
- form.03, .06, .07, .09, .10, .11, .13, .14: placeholders as names, the checkbox box, the placeholder colour, browser validation as a
  native alert, the destination select's width from its widest option, scrolling dialog bodies, selects as read-only fields.
- determinism.01 to .09: the snippet installed from `index.ts` before the router, reseeded on each route change, storage cleared
  with `EXPO_PUBLIC_RWA_FRESH`, local formatters for dates and numbers, the toast timeout kept.

## Places where the pack had no rule

1. Web font. The original loads Plus Jakarta Sans 400 to 800 from Google Fonts; layout.17 covers only `system-ui`. The port loads the
   same faces from `@expo-google-fonts/plus-jakarta-sans` and sets the face per weight.
2. Buttons with `line-height: normal` (the native button font, 13.333px, in map items, thumbs, pins, the room buttons). The port leaves
   `lineHeight` unset and sets `includeFontPadding: false`.
3. CSS margin collapsing (the login hero paragraph's 8 bottom margin into the list's 22). The port uses the collapsed values.
4. An inline label or small text on a line whose height is the block's strut (15px x 1.5 = 22.5): the register and profile strength
   texts, the `.date-grid` labels in the host form and booking box, the settings radius label, the mini-stat labels. The port sets
   `lineHeight: 22.5` on that text.
5. stack.07 (space below an inline-block's baseline) needs the font's ascent and descent; this font's metrics were not available
   without installing it here. The port adds nothing below the selects, inputs and ranges that sit in a line (date-grid cells,
   settings range).
6. `<input type="date">` width: form.12 has no measured row for this font. The port's date fields take the width of their container.
7. `::after` content with an emoji on the explore hero: drawn as a positioned Text.
8. Radial gradients, the cover dot pattern, backdrop blur, the profile hero wash: not drawn (no RN equivalent without a new
   dependency).
9. `<input type="range">`: a track, the accent fill, a thumb, and a transparent TextInput carrying the value as the web's range
   textbox does; a press sets the value, dragging is not ported. Chrome's 16 tall range with its 2 dp UA margin.
10. Charts (recharts): drawn with react-native-svg, using recharts' default margins, axis sizes and its nice-tick step rule. The monotone
    curve of the host chart is drawn as straight segments. Tooltips are not ported.
11. `box-shadow: 0 0 0 Npx` rings (active tier, theme tile, avatar pick, swatches, success check): RN `boxShadow` with spread.
12. `confirm()`: a native alert with Cancel and OK. `window.print()`, the `.ics` download and the clipboard: the share sheet.
13. `location.href = '/'` after clearing data (a reload): the port clears storage, signs out, resets the appearance and replaces the
    route.
14. Every TextInput has `autoCapitalize="none"` and `autoCorrect={false}` so the keyboard does not change typed text.
15. CSS shrinks flex items by default, Yoga does not: `flexShrink: 1` added on text next to icons and on the page-head text column.
16. determinism.02: Expo Router draws `Math.random` for its route keys, so the seeded stream the snippet installs is not in the
    original's order by the time the app draws its toast and booking ids. The app's own draws (`uid`, toast ids) use a second
    mulberry32 stream seeded once from `EXPO_PUBLIC_RWA_SEED` (`src/lib/random.ts`), drawn in the original's order.
17. A tap on a backdrop or a label that is not a control on the web: `onTouchEnd` on a View, so the tree does not count it as a control.
18. Dialog max height: 90 % of the measured app area (the window minus the insets), not of the window.
19. The wrap of a flex row whose second item has `flex: 1` and a min-content wider than the space left (insights loyalty card,
    profile hero, danger zone): the port reads the min-content from the CSS (the 150px tier grid track, twelve 34px avatar buttons)
    and gives the item that min width or a full row, so it wraps as the browser does.
20. Map: CSS `left`/`top` percentages and `translate(-50%, ...)` as RN percentage translates.

## Launches

See `packs/react-web-to-expo/proof/staynest/LAUNCH.md` for the last table. Each launch is listed here with what was fixed after it.

1. Run 50455241100 (commit with the full draft): every route opens, all 15 states reached. The screenshots showed the range's value
   ("4500", "14") drawn in black over the track: Android did not draw the `transparent` text colour. Fixed by drawing the value field
   under the track and thumb in the card's surface colour (gap 9). The profile role badge was still a View in this run; it is a nested
   Text (text.11) from the next commit.

The session was stopped by the coordinator while the screenshots of run 50455241100 were being read, and resumed. After the
resume: the remaining screenshots were checked, `fbcheck.sh export` was run once on commit ab1472d4 (TSC-OK, EXPORT-OK), and no
further launch was run, since the changes after run 50455241100 (range field drawing order and colour, the badge as nested Text)
do not change any route or any state's path. `LAUNCH.md` holds the table of run 50455241100.
