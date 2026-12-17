# GroceryMart: web to Expo mapping

The original is the React + Vite app in `LICENSE-original` (MIT), registered in
[`proof/grocery/PREREG.md`](../../proof/grocery/PREREG.md) with the 15 states of [`flow.json`](../../proof/grocery/flow.json).
Every row names the pack rule it applies. Every number in the port comes from `src/styles/app.css`, the JSX, the font files
or a pack rule. None comes from a capture.

## Out of scope (pre-port.07)

- `window.print()` (the bill detail Print and Print / Save PDF buttons): no print rule. The buttons are there and show a toast.
- `:hover` styles, CSS transitions, the `toast-in` animation and the `@media print` sheet.
- File download (CSV, JSON backup): the same text goes to the system share sheet (`Share.share`).
- Restore backup (a hidden `<input type="file">`): no file picker without a new dependency. The label is drawn and does nothing except a toast.
- `<datalist>` suggestions in the product form, and `backdrop-filter: blur` on the header and dialogs.

## Structure and navigation

| Rule | Web | Port | Where |
| --- | --- | --- | --- |
| routing.01 / routing.02 | react-router `<Route>`s in `App.jsx` | one file per route under `app/` (`customers/[id].tsx`, `bills/[id].tsx`, `billing/[id].tsx`) | `app/` |
| routing.04 | `useParams()`, `useSearchParams()` | `useLocalSearchParams()` | detail routes, `app/billing/index.tsx` |
| routing.06 | `<Route path="*">` | `app/+not-found.tsx` | |
| routing.09 | `BrowserRouter`, no transitions | `Stack` with `headerShown: false`, `animation: 'none'` | `app/_layout.tsx` |
| routing.10 | `<Link to>` and `navigate()` forward | `router.push` after `reseed()` | `go()` in `Shell.tsx` |
| routing.11 | "← Back", "Back to …", "Go to dashboard", the navigate after a delete | `router.navigate` (no stacked copy) | `goBack()` in `Shell.tsx` |
| routing.12 | `Layout.jsx` header, drawer and footer around `<Outlet/>` | a `Shell` every page renders, because the header scrolls with the page (stack.08) | `src/components/Shell.tsx` |
| stack.09 | `.modal-backdrop`, the drawer, its scrim and the toasts are `position: fixed` | overlays outside the page ScrollView (no RN `Modal`), centred with flex | `Shell` `overlay` prop, `Modal.tsx`, `toast.tsx` |
| pre-port.08 | the page starts under the status bar | top safe-area inset as padding | `Shell.tsx` |
| stack.08 | the page scrolls (the header is `position: relative`) | one vertical `ScrollView` with header, content and footer | `Shell.tsx` |
| stack.01 | block children; grids that are one column at 384 dp (`.grid-2`, `.stat-grid`, `.form-grid`, `.settings-grid`, `.detail-list`) | a column `View` with the grid's row gap | every page |
| stack.02 / layout.01 | `display: flex` rows (`.toolbar`, `.page-actions`, `.row-actions`, `.cell-customer`, `.stock-cell`, `.input-row`) | `flexDirection: 'row'` with the CSS `gap`, `alignItems`, `justifyContent` | every page |
| stack.03 | wrapping rows (`.page-header`, `.toolbar`, `.row-actions`, chips) | `flexWrap: 'wrap'` | |
| stack.04 / form.01 | `.field` label above the input | a column: `Text`, then the field, gap 5 | `Field` in `ui.tsx` |
| stack.05 / layout.07 | CSS px and `gap` | the same numbers in dp, `gap` | everywhere |
| layout.02 | `clamp(32px, 4vw, 48px)` | 32 at 384 dp | `PageHeader.tsx` |
| layout.03 | `line-height: 1.02`, `1.05`, `1.1`, `1.5`, `1.6` | `lineHeight = size × factor` | `font()` in `theme.ts` |
| layout.05 | `box-shadow` (`--shadow`, `--shadow-sm`) | `elevation` plus `shadow*` props | `Card`, `Toolbar`, `TableCard` |
| layout.06 | gradients | `expo-linear-gradient` for the hero (its linear layer) and the navy card | `PageHeader.tsx`, `app/index.tsx` |
| determinism.01–03, 06 | frozen clock, seeded `Math.random`, empty storage per state | `src/determinism.ts` (byte copy of the snippet) installed first from `src/boot.ts`; `reseed()` at every navigation; `EXPO_PUBLIC_RWA_FRESH=1` clears AsyncStorage | `index.ts`, `src/boot.ts`, `src/utils/storage.ts` |
| determinism.07 | `toLocaleDateString('en-US')`, `Intl.NumberFormat`, local `Date` maths | formatted by hand in UTC (dates, money grouping, week start) | `src/utils/format.ts`, `app/reports.tsx` |
| determinism.08 | `crypto.randomUUID()` ids | any unique id (`uid()`) | `format.ts` |
| in-app tree | the tree source the capture reads | `src/rwa-rn-tree.ts` (byte copy), mounted under `__DEV__ && EXPO_PUBLIC_RWA_TREE === '1'` | `app/_layout.tsx` |

## Text

| Rule | Web | Port | Where |
| --- | --- | --- | --- |
| text.01 / text.03 | block and flex children (title and subtitle, `.stat-top` items, table cell lines) | one `Text` each | everywhere |
| text.02 | inline runs: the italic last word of the title, `<strong>` counts in Settings, `.req *`, the customer chip | nested `Text` in one `Text` | `PageHeader.tsx`, `ReqLabel`, `app/settings.tsx`, `Billing.tsx` |
| text.04 / text.11 | `.badge` spans | a `Text` with its own padding and background | `Badge` |
| text.05 | the text of a button or link | the `Text` inside the `Pressable` | `Btn` |
| text.06 | strings the web draws once | one string, nothing invented | |
| text.07 | `text-transform: uppercase` (table heads, labels, stat labels) | `textTransform: 'uppercase'` with the source string | `font(…, { upper: true })` |
| text.08 | `letter-spacing: 0.08em`, `-0.025em` | `letterSpacing = em × size` | `font()` |
| text.12 | JSX pieces (`Totals (` + n + `)`, `Page {p} of {n}`, `{n} customers`) | the same pieces in one string | pages |
| tw.06 | `rgba()` colours, `color-mix(in srgb, c 45%, transparent)` | alpha kept; the mix is the colour at 45 % of its alpha | `theme.ts`, `mix45()` in `app/products.tsx` |

## Accessibility and names

| Rule | Web | Port | Where |
| --- | --- | --- | --- |
| a11y.01 | `<button>`, `<a>` | `Pressable` with role button or link, `accessibilityLabel` = the visible text or the `aria-label` | `Btn`, `IconBtn`, `TextLink`, stock and stepper buttons |
| a11y.02 | glyph spans in icon buttons ("Toggle menu", "Close", "Remove item") | the label on the `Pressable` | `IconBtn` |
| a11y.03 | `h1`, `h3` | `accessibilityRole="header"` | `PageHeader`, `CardHead`, `EmptyState` |
| a11y.06 | the off-screen drawer; the CTA text hidden at ≤ 720 px | the drawer stays mounted at `translateX: -260`, its texts carry `accessibilityLabel`s; the CTA link is labelled "+ Bill" | `Shell.tsx` |
| a11y.07 | the active nav link (`NavLink` `.active`) | the active look, no selected state | `Shell.tsx` |

## Forms

| Rule | Web | Port | Where |
| --- | --- | --- | --- |
| form.02 / form.03 / form.07 | placeholders; `aria-label` only on the search and item fields; `::placeholder { color: var(--text-faint) }` | `placeholder` plus `placeholderTextColor`, always set; `accessibilityLabel` only where the web has a name | `Input` |
| form.04 | settings inputs show their value, and their labels are not tied to them | the value as the text, no label | `app/settings.tsx` |
| form.05 | `<select>` | a read-only `TextInput` showing the chosen option; tapping opens an option list | `Select` |
| form.05 / form.08 | `<input type="date">` | a field typed as yyyy-mm-dd, width 140 (the toolbar's `min-width`) | `DateField` in `page.tsx`, `Billing.tsx` |
| form.06 | `<input type="checkbox">` with `margin: 0`, `accent-color` | a 13 × 13 `Pressable`, role checkbox, `accessibilityState.checked`, accent fill | `Checkbox` |
| form.09 | errors after submit, re-validated on change once touched | the same messages and conditions | `forms.tsx`, `Billing.tsx` |
| form.10 | a select sized by its options (Linux Chrome) | ceil(widest option) + 12 + 12 + 1 + 1 + 20, at least the toolbar's 140 | `Select auto` |
| stack.09 / stack.08 | `.modal` with `max-height: 90vh` and a scrolling body | an overlay centred with flex, `maxHeight` 0.9 × the window, body `ScrollView` | `Modal.tsx` |

## Places with no pack rule (what the port does)

These are also in `PORT-LOG.md` under "No pack rule".

| Topic | Port | Where |
| --- | --- | --- |
| CSS automatic table layout | min-content and max-content per column from measured text (break after spaces and hyphens), then the CSS 2.1 distribution; the table scrolls sideways when wider than the card | `src/components/table.tsx` |
| `select { width: 100% }` inside a shrink-to-fit flex row (Reports) | the select gets its auto width + gap 10 + the Export button's width, and the button wraps below | `app/reports.tsx`, `Select extra` |
| `white-space: nowrap` label that widens a one-column grid (product form) | the grid is as wide as the label, inside a horizontal ScrollView | `ProductForm` |
| select height | input height + 2 (Chromium's menulist inner padding, from memory, not checked) | `SELECT_H` |
| `line-height: normal` (buttons, inputs, selects) | Inter's hhea ascender + descender (1984 + 494 per 2048, read from the font file), each rounded at the size | `normalLine()` in `theme.ts` |
| media queries | the values in force at 384 dp written directly (drawer, "+ Bill", 10 14 0 / 14 14 28 paddings, hero 24 18 radius 14, dark band 16 radius 14, one-column grids) | `Shell.tsx`, `PageHeader.tsx`, `widgets.tsx` |
| `includeFontPadding` | `false` on every text so line boxes match CSS | `font()` |
| Hero and card gradients | only the linear layer, start and end from the CSS angle; radial and repeating layers dropped | `PageHeader.tsx`, `app/index.tsx` |
