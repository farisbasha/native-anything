# Port log: GroceryMart (React web) to Expo

One agent, one session, written as the port went. The pack is `packs/react-web-to-expo` at the branch head. The original
is in `/Users/basha/rwa-local/expogate6/s8/orig` (MIT, copied as `LICENSE-original`). The registration is
`proof/grocery/PREREG.md` with `flow.json` (15 states).

Constraint I kept: **no numbers from captures or the judge's output.** The web-ref screenshots and element trees were
used only to read structure: which elements exist, their roles, names and text, and the order. Every size, colour and
spacing comes from `src/styles/app.css`, the JSX, the font files or a pack rule. I did not use older example ports as a
source of numbers. I opened `guarita-log-expo` and `taskify-expo` only for config layout (`package.json` keys,
`app.json` font plugin shape, `index.ts`).

## Files read

Pack:
- `packs/react-web-to-expo/SKILL.md`, `AGENTS.md`, `pack.yaml`
- `checklists/pre-port.md`, `per-unit.md`, `fidelity.md` and the other checklists
- `mappings/routing.md`, `stacking.md`, `layout-and-text.md`, `text-structure.md`, `accessibility.md`, `forms.md`,
  `determinism.md`, `tailwind.md`, `bootstrap-pages.md`
- `snippets/README.md`, `snippets/determinism.ts`, `snippets/rwa-rn-tree.ts` (parts: pressable detection, icon glyphs,
  name rules, opacity/display skipping, SVG handling), `snippets/capture-android.mjs` (tap, type, settle), `snippets/web-outline.mjs`
- `proof/grocery/PREREG.md`, `proof/grocery/SEARCH.md`, `proof/grocery/flow.json`
- `proof/platform/select-width.txt`
- Nothing else under `proof/`, and nothing under `docs/trust/`.

Repository:
- `docs/rn-tree.md`
- `src/modes/app/structural/compare.ts` (how visually hidden items are checked), `src/adapters/rn-tree.ts`, a grep of `look.ts`
- `examples/guarita-log-expo` and `examples/taskify-expo`: `package.json`, `app.json`, `index.ts` only (config shape)

Original (`s8/orig`):
- `LICENSE`, `package.json`, `index.html`, `src/main.jsx`, `src/App.jsx`
- `src/styles/app.css` (all of it, several times)
- `src/context/StoreContext.jsx`, `src/context/ToastContext.jsx`
- `src/components/*.jsx`: Layout, PageHeader, Modal, ConfirmDialog, CustomerForm, ProductForm, SearchInput, StatCard,
  BarChart, EmptyState, InvoiceTemplate
- `src/pages/*.jsx`: Dashboard, Customers, CustomerDetail, Products, Billing, Bills, BillDetail, Reports, Settings
- `src/utils/format.js`, `invoice.js`, `storage.js`, `csv.js`; `src/data/seed.js`

Web references (`s8/web-ref`), structure only: the 15 `*.png` screenshots and `*.tree.json` element trees, read with
`web-outline.mjs` and small python walkers that print role, name, text and kind.

Font files: `Inter_400Regular.ttf` and `InstrumentSerif_400Regular.ttf` from the `@expo-google-fonts` packages (hhea table).

## Commands run

All in the port folder unless noted. Heavy ones were prefixed with `nice -n 10 lockf -t 3600 /Users/basha/rwa-local/.heavy.lock`,
and npm used `npm_config_cache=/Users/basha/rwa-local/npm-cache`.

```sh
npm view expo@58 version; npm view <package> version     # versions, checked against expo's bundledNativeModules.json
npm install --ignore-scripts                              # 555 packages, one ERESOLVE peer warning
python3 (fontTools-free hhea read)                        # Inter 1984/-494/0 per 2048, Instrument Serif 990/-310 per 1000
python3 (seed generator)                                  # copied the original seed rows into src/data/seed.ts
cmp src/rwa-rn-tree.ts ../../snippets/rwa-rn-tree.ts       # identical
npx tsc --noEmit                                          # first run: 2 errors (blur on a ref, a Bill cast); fixed; then clean
npx tsc --noEmit                                          # clean after every route was written
npx expo export --platform android --output-dir /Users/basha/rwa-local/expogate6/port-export
                                                          # Android Bundled, index.ts (1284 modules), one .hbc bundle, 26 assets
node dist/src/cli.js pack check packs/react-web-to-expo   # repo root; first run scanned node_modules, so re-run after cleanup
                                                          # after cleanup: FAIL, 2 errors: "pack is 5.1 MB; the cap is 5 MB"
                                                          # and the docs/trust link in proof/grocery/PREREG.md:111 (not mine)
node dist/src/cli.js agents sync                          # repo root
```

## Pack rules applied

- **No copying the answer** (SKILL.md): numbers only from the source CSS, the JSX, font files and pack rules.
- **pre-port.06 / determinism.01-03, 06-08**: `src/determinism.ts` is a copy of the snippet, installed first (`index.ts` imports
  `src/boot.ts` before `expo-router/entry`). `reseed()` runs at every navigation. `EXPO_PUBLIC_RWA_FRESH=1` clears AsyncStorage.
  Dates and money are formatted by hand in UTC and en-US, and the Reports week buckets use `getUTCDay`.
- **pre-port.07**: out-of-scope web features are listed in `MAPPING.md`.
- **pre-port.08**: the top safe-area inset pads the root.
- **routing.01, 02, 04, 06, 09, 10, 11, 12**: one file per route, `useLocalSearchParams`, `+not-found`, a Stack with no header
  and no animation, `push` forward, `navigate` for back and home, the layout as a `Shell` component.
- **stack.01-05, 08, 09**: rows for flex, wrap where CSS wraps, column grids at 384 dp, labels above fields, dp = px, one
  ScrollView for the page, overlays for the drawer, the dialogs and the toasts.
- **layout.01-03, 05-07**: flex rows, `clamp()` at the phone width, absolute line heights, shadows as elevation, gradients
  with expo-linear-gradient, `gap`.
- **text.01-08, 11, 12**: one Text per block, nested Text for inline runs, badges as styled Text, uppercase via
  `textTransform` with the source string, letter-spacing in dp, JSX pieces in one string.
- **a11y.01-03, 06, 07**: roles, labels from the visible text or `aria-label`, headers, the hidden drawer and CTA text as
  labels, no selected state on the active link.
- **form.01-10**: label Text above the field, placeholders with `placeholderTextColor`, value-as-name where the label is not
  tied to the input, select as a read-only field with an option list, date as a typed field, the 13 × 13 checkbox, the same
  validation messages and events, the select width from form.10 with the Linux Chrome +20.
- **tw.06**: colours keep their alpha (`color-mix(… 45%, transparent)` = alpha × 0.45).
- `src/rwa-rn-tree.ts` is a byte copy, mounted only under `__DEV__ && EXPO_PUBLIC_RWA_TREE === '1'`.

Choices taken from the in-app tree rules (`docs/rn-tree.md`, `rwa-rn-tree.ts`):
- Backdrops and the drawer scrim close on `onTouchEnd`, not `onPress`, so they do not count as pressable items.
- The Restore backup label is a plain View + Text (the web lists it as text, not a button).
- The bar charts are react-native-svg `Svg`s labelled "bar chart" with role image. Their SVG texts are not listed, as on the web.
- The hero is a LinearGradient (an image background, which colour checks skip).

## No pack rule: what I did

1. **CSS automatic table layout.** Every table (customers, products, bills, invoice, reports, customer history, dashboard) is
   `width: 100%` with auto layout. The pack has no rule. I measured each cell's min-content (words, a break after a hyphen)
   and max-content with hidden `onTextLayout` Texts. Then I used the CSS 2.1 distribution: min if the sum of mins ≥ available,
   max scaled up if the sum of maxes ≤ available, otherwise interpolated. A table wider than the card scrolls sideways
   (`.table-wrap { overflow-x: auto }`). Risk: Android may not break "INV-0001" after the hyphen the way Chrome does.
   `.table th, .table td { text-align: left }` beats `.ta-r` on specificity, so every cell is left-aligned, as in the CSS.
2. **`line-height: normal`.** Buttons, inputs and selects get `normal` from the UA `font` shorthand. I computed it from
   Inter's hhea metrics read from the font file: round(size × 1984/2048) + round(size × 494/2048). Links (`a.btn`) inherit 1.5.
3. **Select height.** Input height + 2, for Chromium's 1 px top and bottom menulist padding. This is from memory of
   Chromium's theme code, not a file I opened. Unverified.
4. **intrinsic input width: no rule yet (form.08).** The bills toolbar's `<input type="date">` has `width: auto; min-width: 140px`.
   Chrome's intrinsic date-field width has no rule, so I used 140 and did not take a number from the screenshots. The toolbar
   may wrap differently from the web.
5. **`select { width: 100% }` in a shrink-to-fit flex row (Reports hero).** The row's max-content is the select's own width
   + gap 10 + the Export button, and the percentage then resolves to that, so the button wraps below. I set the select to
   form.10 width + 10 + the measured Export button width (text + padding 15 + 15 + borders 2).
6. **Nowrap label widening a one-column grid (product form).** `.checkbox { white-space: nowrap }` makes the accessory label
   the grid's min-content. The grid is as wide as the label (13 + 7 + measured text), inside a horizontal ScrollView. The
   web capture shows a sideways scroll offset that comes from the driver. The port starts at 0 and cannot reproduce it.
7. **Media queries.** The pack has no rule for them. I wrote the values in force at 384 dp directly: drawer navigation
   (≤ 1080), one-column grids (≤ 860), header 10 14 0, content 14 14 28, hero 24 18 radius 14, dark band 16 radius 14, the
   "+ Bill" CTA, one-column forms and footer (≤ 720).
8. **CSS `::before` content.** At ≤ 720 px the CTA shows "+ Bill" through `::before`, which the web tree does not list as a
   text. The port has to draw it as a Text, so expect an extra text, or a name finding, on every state.
9. **`flex-shrink` default.** CSS flex items shrink by default and React Native's do not. Header items get `flexShrink: 1`.
10. **`includeFontPadding: false`** on every text, so line boxes are the CSS line height.
11. **Gradients.** The hero's radial and repeating layers and the dark band's `::before` glow are dropped. Only the linear
    layer is kept, with start and end points from the CSS angle. The navy card on the dashboard keeps only its linear layer.
12. **`backdrop-filter: blur`** (header, dialogs) is not ported. The pack has no tested mapping.
13. **Fonts.** Inter (400/500/600/700) and Instrument Serif (400 normal and italic) are bundled through the expo-font config
    plugin, so they need a development build. Expo Go would fall back to system fonts.
14. **Printing** (`window.print()`) has no counterpart. The buttons show a toast.
15. **Downloads** (CSV, JSON backup) go to `Share.share` with the same text. **Restore backup** needs a file picker (a new
    dependency), so it is not ported. **`<datalist>`** suggestions in the product form are not ported.
16. **Checkbox text** is a separate Text and is not tappable (form.06 puts the role and name on the box).
17. **The drawer's place in the tree** differs from the DOM: it is an overlay after the page, not inside the header.
18. **autoFocus** on the first form field is kept, so the soft keyboard opens with the add-customer and add-product dialogs.
19. **Billing page** (`/billing`, `/billing/:id`) is in no registered state. All of its behaviour is ported (customers,
    walk-in fields, products, quantity stepper, accessories and presets, discount, tax, shipping, round-off, payment,
    validation, save, reset, quick-add). The one-column layout at ≤ 720 px follows the CSS, without detailed measurement.

## Main risk for the run

- **customer-form-invalid** and **product-form-invalid**: the dialog is `max-height: 90vh` with a scrolling body, so the
  "Add customer" and "Add product" submit buttons sit below the bottom of the screen at 384 × 808 dp. On the web the driver
  scrolls the element into view; the Android script taps the on-screen centre of a name match. A faithful port puts the
  button off-screen, so these two states may not be reachable on the phone. I kept the dialog faithful rather than
  invent a layout.
- The "+ Add customer" and "Add customer" names overlap (partial match). The flow taps "+ Add customer" first, while the
  page button exists, and the dialog's own button second.

## Pack check result

`pack check` fails with two errors after this port:
- **Size cap.** The pack was 4,772,542 bytes before the port. The port adds 307,634 bytes (48,142 of them the required byte
  copy of `rwa-rn-tree.ts`), so the total is 5.08 MB against a cap of 5,000,000 bytes. Getting under means cutting 81 KB, which
  is more than all the comments (21 KB) and would gut the port. I left the cap and the other files alone (the cap is a check
  rule, and other packs' files are not mine). A maintainer has to decide: raise the cap, move proof captures out of the
  pack, or trim the port, for example by making the Billing page (in no registered state) smaller.
- **`proof/grocery/PREREG.md:111`** links to `docs/trust/expo-sample8-limits.md`, which does not exist in this checkout. The
  registration is not mine to edit.

The warnings left are in `proof/grocery/PREREG.md`, `SEARCH.md` and `proof/gymlog/README.md`, none written by this port.

## Commit

node_modules and the lockfile were deleted before the commit (python `shutil.rmtree` and `os.remove` on absolute paths).
