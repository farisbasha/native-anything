# Port log: ExpenseFlow (React web) to Expo

Port of [nehal13-p/ExpenseFlow](https://github.com/nehal13-p/ExpenseFlow) at `edec098155ce58861dd574dae979face64678761` (MIT, `LICENSE-original`),
with `packs/react-web-to-expo` only. Registration: `packs/react-web-to-expo/proof/expenseflow/PREREG.md` and `flow.json` (14 states).
Every number in the port comes from the original's CSS, JSX and data, from the Inter font file, or from a pack rule. Nothing was read off the
captures or off any judge output. Captures (`web-ref/`) were opened for structure only: which texts and controls exist, row or stack, names.

## 1. Files read

Pack: `SKILL.md`, `AGENTS.md`, `pack.yaml`, `checklists/done-when.md`, `fidelity.md`, `per-unit.md`, `pre-port.md`, `mappings/README.md`,
`accessibility.md`, `bootstrap-pages.md`, `determinism.md`, `forms.md`, `layout-and-text.md`, `routing.md`, `stacking.md`, `tailwind.md`,
`text-structure.md`, `snippets/README.md`, `snippets/determinism.ts`, `snippets/rwa-rn-tree.ts` (header, the scroll command `mainScroller`/`perform`),
`proof/expenseflow/PREREG.md`, `proof/expenseflow/flow.json`, `proof/platform/select-width.txt`, `proof/platform/date-width.txt`.
Repository: `AGENTS.md`/`CLAUDE.md`, `docs/rn-tree.md`, `docs/web-to-expo.md` (section "Hosted emulator"), `harness/contrib/pack-app.md`,
`scripts/expo-dev-proof.sh` (grep for install, prebuild and the `EXPO_PUBLIC_RWA_*` values only).

Original (`s11/src`): `package.json`, `package-lock.json` (versions of lucide-react and recharts only), `index.html`, `src/main.jsx`, `src/App.jsx`,
`src/index.css` (all 1691 lines), `src/data/categories.js`, `src/data/transactions.js`, `src/pages/*.jsx` (all nine), `src/utils/*.js` (all three).

Captures of the original (`s11/web-ref`): the 14 `*.tree.json` through `snippets/web-outline.mjs` (texts, controls, names, row/stack), the raw items
of `analytics.tree.json` for the chart legend and the hidden "0", and `dashboard.png`. Read for structure only.

Earlier example ports (read **before** the instruction not to use them as a source was applied to scaffolding; no number taken from them):
`examples/fitpulse-expo/package.json`, `app.json`, `index.ts`, `tsconfig.json`, `src/boot.ts`, `app/_layout.tsx`;
`examples/grocery-expo/package.json`, `app.json`, and `src/theme.ts` lines 150-215. What came from them: the dependency list and versions of
an Expo SDK 58 port (pack.yaml names SDK 58 / RN 0.88), the `index.ts` + `src/boot.ts` order for the determinism shim, the shape of the root layout
(`RwaTreeRoot`, safe-area padding, `reseed()` on path change), and the `expo-font` config-plugin form that bundles Inter as one family with
one file per weight. Their numbers (grocery's line-height function, radii, colours) were not used: Inter's metrics were read from the TTF
myself (section 4).

## 2. Commands run

Reading (no side effects): `cat`/`sed`/`grep`/`wc`/`ls` on the files above; `node packs/react-web-to-expo/snippets/web-outline.mjs <state>.tree.json`
for the 14 trees (outputs under `expogate7/tmp/outline/`); small `python3 -I` readers for raw tree items (the chart legend, the hidden "0", the
select and field items of transactions and category-invalid) and for the Inter TTF tables; a `python3` check that every web text and control
name is in the port source (all present; the rest are computed values or template names).

Building (in the port folder, heavy ones under `nice -n 10 lockf -t 3600 /Users/basha/rwa-local/.heavy.lock`, `npm_config_cache=/Users/basha/rwa-local/npm-cache`):

```
npm view lucide-react-native versions --json          # 1.86.0 exists, the original's lucide-react version
npm install --ignore-scripts --no-audit --no-fund       # 554 packages; one "ERESOLVE overriding peer dependency" warning
npx tsc --noEmit                                         # see section 6
CI=1 npx expo export --platform android --output-dir /Users/basha/rwa-local/expogate7/port-export
cmp src/rwa-rn-tree.ts ../../snippets/rwa-rn-tree.ts     # identical
/Users/basha/rwa-local/expogate7/s11/launch.sh           # section 7
```

## 3. How the port is built

- `app/` holds one file per route of App.jsx plus `+not-found.tsx`; screens live in `src/pages/`, shared pieces in `src/components/`
  (`Shell.tsx`: rail + main in one ScrollView and the dialog host; `ui.tsx`: cards, panels, buttons, fields, dialog, table; `Charts.tsx`).
- `src/theme.ts` holds every colour and the rail numbers with their CSS lines; the cascade was resolved at 384 px before the screens were
  written (MAPPING.md, "Cascade resolved at 384 px").
- `src/lib/store.tsx` is App.jsx's state with the same storage keys; `src/lib/format.ts` replaces `toLocaleString('en-IN')`.
- `src/data/*.js` and `src/utils/*.js` are the original files, byte for byte (`allowJs`, not type-checked).
- `src/rwa-rn-tree.ts` is a byte copy of the snippet, mounted in `app/_layout.tsx` only under `__DEV__ && EXPO_PUBLIC_RWA_TREE === '1'`;
  `src/determinism.ts` is the snippet, installed by `index.ts` -> `src/boot.ts` before `expo-router/entry`.

## 4. Pack rules applied

pre-port.05 (app area 384 x 808: every media rule up to 1100 px applied), pre-port.07, pre-port.08; determinism.01, .02, .03, .06, .07, .08;
routing.01, .06, .09, .11, .12, .13, the "Modal hides the page" note; stack.01, .02, .03 (header buttons that wrap like words), .04, .05, .08,
.09; text.01, .03, .05, .06, .08, .12; a11y.01, .02, .03, .06, .07, .09; form.01, .02, .03, .05, .06, .07, .08 (search input width from the
CSS), .09, .11; layout.01, .02, .03, .04, .05 (shadows left out), .07; tw.04 and tw.09 (by analogy: weights kept exactly, hover and wide-screen
variants left out); fidelity.01 to .08 (by reading, section 1); checklists per-unit.01, .02, .04.

Derived for this port, each from the CSS or the font, not from a capture:
- Inter `line-height: normal`: hhea ascender 1984, descender -494, line gap 0, unitsPerEm 2048 (the OS/2 typo values are the same and
  USE_TYPO_METRICS is set); each side rounded to whole px. Used for every text and for field heights (fields have no height in the CSS).
- An icon inside a button sits on the text baseline: the line box is the icon above the baseline plus the font's descent
  (`.icon-button`: 11 + 19 + 4 + 11 + 2 border; the user-agent buttons: 18 + 4 + 2 x 2 border). Below the baseline is `descent()`.
- Table rows: `padding` top + bottom + the tallest cell (an `.icon-button` in Transactions, an `.action-button` in Recurring) + the 1 px border.
- Adjacent vertical margins collapse (CSS 2.1 8.3.1): panel-header 23 / budget-amount 32, panel-header 23 / chart-container 15,
  modal-header 25 / label 16.

## 5. Where the pack had no rule, and what I did

1. **Web font Inter.** No rule for bundling a web font. Bundled `@expo-google-fonts/inter` 400-800 through the `expo-font` config plugin as one
   family `Inter` (one file per weight, so `fontWeight` picks the face); the form was taken from an earlier port's `app.json` (section 1).
2. **`line-height: normal`.** No rule. Computed from the TTF's hhea metrics (section 4). The capture was not used to check it.
3. **User-agent controls.** Transactions and Categories use classes with no CSS (`.primary-button`, `.secondary-button`, `.page-header`), and the
   filters use unstyled inputs. No rule for Chrome's default button and field look. Used Chrome's user-agent sheet as I know it: button face
   #efefef, 2 px border drawn #767676, black text; inputs 2 px border #767676, padding 0 (the `*` reset). While reading a raw tree item for
   structure I saw that the web lists the button's border colour differently; I did not change mine to it (no source for it).
4. **Select height.** `form.10` gives a select's width, not its height. Used `line-height: normal` of 13.333 px + padding + border (40).
   Chrome's menulist may draw its line differently; not known.
5. **Date field height.** `form.12` gives the width only. Used the same formula as a text field. Chrome's date field has inner edit fields
   whose padding I could not confirm from a source, so a difference of a few dp is possible; left as is rather than tuned.
6. **Unstyled text input width** (the Transactions add form, `.form-group` with an inline label and an input of intrinsic width): form.08 says
   "intrinsic input width: no rule yet". The form is not a registered state; drawn as label above a full-width field.
7. **Auto table layout.** No rule. Columns as wide as their widest cell (nowrap), the last column takes any rest (the web spreads it in
   proportion; with the seeded data both tables are wider than their panels, so nothing is spread).
8. **recharts.** No rule for charts. Drawn with react-native-svg from recharts' defaults (margin 5, YAxis width 60, XAxis height 30, 5 nice
   ticks, barCategoryGap 10 %, barGap 4, legend centred at the bottom at `bottom: 5`, legend icons 14 x 14 with margin-right 4, items
   margin-right 10, legend sorted by value as recharts 3 does). Axis ticks and pie labels are SVG text and stay out of the tree, as on the web.
   The legend icons get the names the web tree lists ("Income legend icon"), and recharts' off-screen measuring span "0" is an accessibility
   label (a11y.06). Geometry of bars and slices is unmeasured.
9. **`backdrop-filter: blur(3px)`** behind the dialogs: SKILL.md says no tested mapping (`expo-blur` untested). Not drawn; the scrim colour is
   kept. The compare may see colours behind the dialogs differently.
10. **File download / upload.** CSV export, report export and backup download go to `Share.share` with the same text; CSV import and backup
    restore need a file picker (a new package): an Alert says it is not available. None is in a registered state.
11. **The select's option list.** The web opens Chrome's native popup; the port opens a list below the field. Not in a registered state.
12. **Placeholder of an empty date field.** Chrome draws "mm/dd/yyyy" in the field colour; drawn as the placeholder (not a Text, form.02).
13. **Legend icons and the hidden "0".** Not numbers of geometry but names: taken from the web tree as fidelity.05 / a11y.06 prescribe.

## 6. Checks

- `npx tsc --noEmit`: no errors (after keeping the original utils and data as `.js` with `allowJs`; the first try with renamed `.ts` copies
  failed on implicit `any`).
- `npx expo export --platform android`: bundled, 3467 modules, one Hermes bundle (5.4 MB), no error.
- `src/rwa-rn-tree.ts`: `cmp` with the pack snippet, identical.

## 7. Launch (SKILL.md method step 6)

1. Run 50394375176 (commit bbe5ef41): stopped at "Boot the emulator" (`sdkmanager failed or timed out`) before the port was built. Not a
   port result; relaunched without changes to the port beyond the legend icon names and these documents.
2. Run 50398516830 (commit 305c15f9): every route opens (8 of 8), every state reached (14 of 14). Screenshots looked at: dashboard,
   transactions-no-match (the capture scrolled to the search field; "zzzz" typed, every summary at zero), category-invalid (the message under
   the type field, dialog over the rail), payment-add (the date 2026-03-02 from the frozen clock), analytics. The table is in
   `proof/expenseflow/LAUNCH.md`. Seen but not changed: the bar chart's Y ticks end at 80000 where recharts' own nice-step rule may pick
   another step (SVG, not in the tree; recharts' step rule is unmeasured here).
