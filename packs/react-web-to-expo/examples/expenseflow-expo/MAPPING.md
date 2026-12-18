# MAPPING: ExpenseFlow (React web) to Expo

Rule ids are `react-web-to-expo/<id>`. "CSS n" is a line of the original's `src/index.css` at the pin. Numbers are from the CSS, the JSX,
the data, the Inter TTF or a pack rule; none was read from a capture. Rows marked **gap** have no pack rule (PORT-LOG section 5).

## Scaffold and routes

| Web | Expo | Rule / evidence |
|---|---|---|
| `BrowserRouter`, `Routes`, nine `Route`s and `path="*"` (App.jsx) | `app/index.tsx`, `transactions`, `budgets`, `goals`, `analytics`, `recurring`, `categories`, `reports`, `settings`, `+not-found.tsx` ("Page coming soon!"), one `Stack` without header or animation | routing.01, routing.06, routing.09, routing.13 (no `src/app`) |
| `NavLink` in the sidebar | `Pressable accessibilityRole="link"`, `router.navigate(path)`, active look from `usePathname()` with `end` exact for `/`; no `accessibilityState` | routing.11, routing.12, a11y.07, a11y.09 |
| Nav link labels `display: none` below 700 px (CSS 404-409) | no Text, no label: the web name is empty | fidelity.05 |
| `.app-layout` flex row, `min-height: 100vh` (CSS 24-27); rail `margin-top: auto` bottom link (92-94) | one vertical `ScrollView` (`flexGrow: 1`) around a row of rail + main; Settings link at `marginTop: 'auto'` | stack.08, stack.02 |
| Page under the status bar | root padded by `useSafeAreaInsets().top` and `.bottom` | pre-port.08, stack.09 |
| `localStorage` keys `expenseflow_*` (App.jsx) | AsyncStorage, same keys, loaded before the first screen | determinism.03, determinism.06 |
| Frozen clock and seeded random of the driver | `src/determinism.ts` (snippet), installed in `index.ts` via `src/boot.ts`, `reseed()` on path change | determinism.01, determinism.02 |
| `toLocaleString('en-IN')`, `{ month: 'short', year: 'numeric' }` | `src/lib/format.ts`, en-IN grouping by hand | determinism.07 |
| `Date.now()` ids | kept (`Date.now()`) | determinism.08 |
| `src/data/*.js`, `src/utils/*.js` | copied unchanged (`allowJs`) | SKILL.md method step 3 |
| Inter 400-800 from Google Fonts (CSS 1) | `@expo-google-fonts/inter` bundled by the `expo-font` plugin as family `Inter`, one file per weight; `fontWeight` picks the file | **gap** (no font rule in the pack) |
| `line-height: normal` (no `line-height` anywhere in the CSS but 1666, 1686) | `normalLine(size)` = round(size x 1984/2048) + round(size x 494/2048), hhea of Inter_400Regular.ttf | layout.03 (absolute line height); the metric itself is a **gap** |
| `font-weight` 500 / 600 / 700, UA bold of h1-h3 and `strong` | `fontWeight` '500' / '600' / '700' | tw.04, layout.04 |
| `letter-spacing: -0.8px` (CSS 147), `-1px` (252) | `letterSpacing` -0.8, -1 | text.08 |

## Cascade resolved at 384 px

| Web | Value used | Evidence |
|---|---|---|
| `.sidebar` | 65 wide, padding 20 / 8, white, right border 1 #e9edf4 | CSS 29-36, 394-396 |
| `.brand` / `.brand-icon` | centred, margin-bottom 35; 39 x 39, radius 11, #315efb, IndianRupee 22 white | CSS 38-59, 399-402 |
| `nav` / `.nav-item` | column gap 7; row centred, padding 13 / 8, radius 9, #778196, active #315efb on #eef2ff, icon 19 | CSS 69-90, 411-414 |
| `.main-content` | padding 22 / 13 | CSS 421-423 |
| `.summary-card` | white, 1px #e5e7eb, radius 12, padding 16 (the later rule and the 600 px rule win over CSS 209-215) | CSS 1423-1430, 1473-1475 |
| `.summary-card h2` | 24 px 700, margin 16 0 6, letter-spacing -1 (kept from the first rule) | CSS 249-253, 1447-1452 |
| `.summary-card p` | #64748b 12 px, margin 0 (wins over `.summary-card > p`: same specificity, later) | CSS 255-259, 1454-1459 |
| `.positive` / `.negative` | `!important` green / red on the dashboard's p | CSS 261-269 |
| `.modal-overlay` | rgba(20, 29, 47, 0.48), padding 20, centred (the later rule) | CSS 983-993 over 527-536 |
| `.category-list` | gap 10 (also on Analytics: the later rule) | CSS 911-915 over 770-774 |
| `.form-error` | #d92d3f, 13 px, margin-top 12 | CSS 1077-1081 over 732-736 |
| `.topbar` | column, items at the start, gap 20, margin-bottom 32 | CSS 137-143, 383-386 |
| `.transactions-heading` | column, stretch, gap 15, margin-bottom 25; Reports: items at the start | CSS 437-453, 588-594, 1407-1410 |
| `.transaction-controls` | column, stretch, gap 15, margin-bottom 20 | CSS 455-460, 588-594 |
| `.summary-grid`, `.content-grid`, `.budget-grid`, `.goals-grid`, `.analytics-grid`, `.insights-grid`, `.report-*` grids, `.category-*` grids | one column each, with their gaps | CSS 416-419, 644-648, 738-742, 798-802, 1113-1123, 1385-1393, 1467-1471, 1675-1678 |
| `.recurring-panel`, `.report-filter`, `.report-monthly-panel` | padding 15 / 17 / 15 | CSS 837-841, 1395-1401 |
| `.category-summary .summary-card`, `.category-section`, `.modal-form` | padding 18 / 17 / 21 | CSS 1125-1135 |
| Adjacent block margins | collapse to the larger: panel-header 23 + budget-amount 32 = 32; panel-header 23 + chart-container 15 = 23; modal-header 25 + label 16 = 25 | CSS 281, 342, 763, 1020, 1050 (CSS margin collapsing) |

## Text, controls, forms

| Web | Expo | Rule |
|---|---|---|
| Every block text (h1, h2, h3, p, span in a flex row, strong, small) | its own `Text`; flex children separate | text.01, text.03 |
| No `inlineRun` anywhere in the 14 trees | no nested spans needed | text.02 |
| `{n} transactions`, `Across {n} day{s} with expenses`, `-₹{n}` | the same pieces in one `Text` | text.12 |
| h1 / h2 / h3 | `accessibilityRole="header"` | a11y.03 |
| `<button>` with an icon and text, `aria-label` buttons | `Pressable accessibilityRole="button"` with `accessibilityLabel` = the web's name | a11y.01, a11y.02 |
| Goal progress `role="progressbar"` with `aria-label` | `accessibilityRole="progressbar"`, the same label | a11y.01 |
| recharts legend icons, named "<value> legend icon" in the web tree | `Svg accessible accessibilityRole="image"` with that label | fidelity.05 |
| recharts' off-screen measuring span "0" (visually hidden) | an accessible `View` with `accessibilityLabel="0"`, no text | a11y.06 |
| Inputs with a placeholder and no label (modal forms, search) | `TextInput` placeholder, `accessibilityLabel` = the placeholder; no `Text` | form.02, form.03 |
| `aria-label` inputs ("Start date", "Minimum amount", ...) | `accessibilityLabel` | form.03 |
| `<label htmlFor>` (Categories), `<label>` wrapping (Reports) | a `Text` above the field, the label as the field's name | form.01, stack.04 |
| `placeholder` without `::placeholder` | `placeholderTextColor="#757575"` | form.07 |
| `<select>` | read-only `TextInput` showing the option's text, the web's name (none when unlabelled); a tap opens the options below it | form.05 |
| `<input type="date">` | a `TextInput` that shows the value (`yyyy-mm-dd`) and accepts typed dates; empty: "mm/dd/yyyy" as placeholder in the field colour | form.05 |
| `<input type="checkbox">` | `Pressable accessibilityRole="checkbox"`, `accessibilityState.checked`, a 13 x 13 box; `* { margin: 0 }` removes the UA margin | form.06 |
| "Please enter a category name." (`role="alert"`) after submit | `Text accessibilityRole="alert"`, same condition and event | form.09 |
| `required` / `min` bubbles, `alert()`, `confirm()` | `Alert.alert` (not compared) | form.09 |
| Dialogs (`position: fixed; inset: 0`) | an absolutely placed overlay over the whole screen (rail included), centred with flex; never `Modal` | stack.09, routing.md "Modal hides the page" |
| `.transaction-modal` `max-height: 90vh; overflow-y: auto` | a `ScrollView` body, max height 0.9 x the app area, submit inside | form.11 |
| `.search-box input { width: 115px }` | width 115 | form.08 (the source gives a width) |
| Unstyled inputs of Transactions' filters and form | 16 px, UA 2 px border, padding 0 (`*` reset); width stretched (column, stretch) | form.08; the add form's inline label + intrinsic width is a **gap** |
| `<table>` in `overflow-x: auto` | horizontal `ScrollView`; columns as wide as their widest cell (nowrap); row heights from padding + tallest cell + border | stack.08; auto table layout is a **gap** |
| `backdrop-filter: blur(3px)` | not drawn | SKILL.md (no tested mapping) **gap** |
| recharts BarChart / PieChart | react-native-svg with recharts' defaults (margin 5, YAxis 60, XAxis 30, legend at the bottom) | **gap** |
| Hover rules, transitions, the modal's entry animation | left out (no hover, no animation at rest) | tw.09, determinism.04, pre-port.07 |
| CSV / backup download | `Share.share` with the same text | **gap** |
| CSV import, backup restore (file input) | no file picker; an Alert says so | **gap** |

## Out of scope (pre-port.07)

Hover and focus styles (CSS 929-970, 1043-1046, 1071-1075, 1109-1111, 1162-1166, 1252-1255, 1432-1435), CSS transitions and the
`categoryModalEnter` animation (1002-1014), `button:focus-visible` outlines (656-661), the native select and date pickers, file download
and upload, `window.confirm` / `alert` (as `Alert`), `/settings` (not a state: 422 dp wide on the web).
