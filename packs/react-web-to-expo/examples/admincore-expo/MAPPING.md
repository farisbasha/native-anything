# AdminCore to Expo: mapping

Port of [AliAl-ojeely/admin-core](https://github.com/AliAl-ojeely/admin-core) at `4476552a5bad85e4843c35eb7f21e969a6ea8d62` (MIT, see
`LICENSE-original`) with the `react-web-to-expo` pack. Every number in the port comes from the original's CSS (`src/styles/*.css`, the
`@media (max-width: 800px)` and `(max-width: 700px)` blocks being the phone's), its theme tokens, its markup and data, or from a pack
rule; none is read from a capture (SKILL.md, "No copying the answer"). How the port was made, file by file: `PORT-LOG.md`.

## Files

| Original | Port | Rule ids |
| --- | --- | --- |
| `src/main.tsx`, `src/app/App.tsx` (HashRouter, Guard, ModuleGuard, StatusPage) | `app/_layout.tsx`, `app/(workspace)/_layout.tsx`, `src/app/ModuleGuard.tsx`, `app/+not-found.tsx` | routing.01, routing.06, routing.09, pre-port.08 |
| `/login`, `/`, `/users`, `/activity`, `/access`, `/settings` | `app/login.tsx`, `app/(workspace)/index.tsx`, `users.tsx`, `activity.tsx`, `access.tsx`, `settings.tsx` | routing.01, routing.02 |
| `src/app/context.tsx`, `src/app/branding.tsx`, `src/app/storage.ts` | same paths; `localStorage` to AsyncStorage with a memory copy, `sessionStorage` to memory | determinism.03, determinism.06 |
| `src/core/**` (model, demo data, i18n, analytics, registry, widget layout, table engine, palette, providers) | `src/core/**`, unchanged except `demo.ts`'s id generator | determinism.08 |
| `src/styles/tokens.css` and the accent palette | `src/theme.ts` | tw.01 (token file), tw.06 |
| `src/components/Layout.tsx` | `src/components/Layout.tsx` (`WorkspaceScreen`) | routing.12, stack.08, stack.09, a11y.06, a11y.07 |
| `src/components/shared.tsx` | `src/components/shared.tsx`, `src/components/ui.tsx` | stack.09, form.11, a11y.01, a11y.02 |
| `react-icons/fi` | `src/components/Icon.tsx` (Feather geometry in react-native-svg) | a11y.02, a11y.05 |
| `src/components/forms/*`, `src/components/data/ColumnMenu.tsx` | `src/components/forms/FormFields.tsx`, `SelectField.tsx` | form.01, form.03, form.05, form.06, form.09 |
| `src/components/data/DataTable.tsx` | `src/components/data/DataTable.tsx`, `autoTable.tsx` | form.03, form.06, form.10 (measuring method), stack.02, text.12 |
| `src/features/**` | `src/features/**` | below |
| `Intl.DateTimeFormat`, `Intl.NumberFormat` | `src/format.ts` | determinism.07 |

## Styles and structure (per state)

| Web | Expo | Rule |
| --- | --- | --- |
| `body { font-size: 14px; line-height: 1.5 }`, inherited as a factor | `font(size, 1.5)` on every Text without its own line-height | layout.03 |
| `h1 { clamp(23px, 2.7vw, 31px); line-height 1.2; letter-spacing -0.035em; 700 }` | 23 dp at 384 dp, `lineHeight` 27.6, `letterSpacing` -0.805 | layout.02, layout.03, text.08 |
| `.login-form h1 { clamp(24px, 3vw, 30px) }`, `.login-form { padding: clamp(20px, 4vw, 34px) }` | 24 dp (`letterSpacing` -0.84), padding 20 | layout.02, text.08 |
| `h2 { 16px; line-height 1.4; 650 }`, `.modal-header h2 { 20px }` | `H2` 16/22.4, dialog title 20/28 | layout.03 |
| `.button` (inline-flex, gap 8, padding 10/15, min-height 40, radius 8, 600, line-height 1.3); `.small` | `Button` in `ui.tsx` | stack.02, layout.03 |
| `.icon-button` 36 x 36, icons at 18 | `IconButton` | a11y.02 |
| `.avatar` (aria-hidden, drawn) | `Avatar`: a Text inside a hidden view | a11y.05, text.08 |
| `.workspace` at 800 px and below: the sidebar is a fixed drawer (`min(280px, 86vw)`) over a scrim | absolute overlay with `zIndex`, scrim `Pressable` named "Close navigation" | stack.09 |
| `.topbar` sticky, `.content` scrolls with the footer, `.workspace-main` at least the screen high | topbar outside the `ScrollView`; `contentContainerStyle={{ flexGrow: 1 }}`, content `flex: 1` | stack.08 |
| `.skip-link` (moved off screen) | a 1 x 1 `View` with `accessible` and the label | a11y.06 |
| NavLink with `aria-label`, `.active` look | `Pressable` `accessibilityRole="link"`, label; active colours only, no state | a11y.07, routing.11 |
| `<Link className="button">` (Manage users, View all activity) | `Button link` (`accessibilityRole="link"`), `router.push` | routing.08, routing.10 |
| `.page-heading` (flex, wrap, `align-items: flex-start` on a phone, gap 16) | row with `flexWrap`, `flexShrink: 1` on both items (CSS default) | stack.02, stack.03 |
| "Welcome back, <bdi>Alex</bdi>" | one `Text` with a nested `Text` | text.02, text.12 |
| `.activity strong`: "Created · <bdi>Olivia Chen</bdi>" | one `Text`: `{t(action)}{' · '}<Text>{subject}</Text>` | text.02, text.12 |
| `.chart-legend dd`: `3 <span>· 25%</span>` | one `Text` (650) with a nested muted 400 `Text` | text.02 |
| Stat cards: `.stat-top` row, `.stat-icon`, `strong` 25 px with `letter-spacing -0.04em` | row `View`, two `Text` | text.01, text.03, text.08 |
| `.dashboard-widget-grid`: 8 columns, `widget-stat` spans 4, charts and activity the whole row, gap 10 | wrapping row; item width = span x column + (span - 1) x gap of the measured width | stack.03, stack.05 |
| `.chart-summary` (align-items baseline) | `alignItems: 'baseline'` | stack.02 |
| `<label><input type="checkbox"><span>Total users</span></label>` (widget editor) | `Checkbox` 16 x 16 with the user-agent margin 3 3 3 4, `accessibilityRole="checkbox"`, state checked; the span its own `Text` | form.06 |
| `.gad-checkbox` (`margin: 0`, `aria-label`) | `Checkbox` without margin, the aria-label as name | form.06 |
| Search input with `aria-label` = placeholder, no visible label | `TextInput` with `accessibilityLabel` and `placeholder`; no `Text` | form.03, form.07 (Chrome's #757575: no `::placeholder` rule in the CSS) |
| User form: `<label for>` above each input | `Text`, then `TextInput` named by the label | form.01 |
| `SelectField` (a button `role="combobox"` showing its value) | `Pressable accessibilityRole="combobox"` showing the value; the list in a transparent `Modal` | form.05 |
| Validation: `validateUser` message drawn as `.failure` at the top of the form; the browser's `required` bubble | `Failure` at the top of the form on the same event (submit); the bubble is an `Alert` (not compared) | form.09 |
| `<dialog>` with `showModal()` (user form, delete confirmation) | overlay `View` (`position: absolute`, all edges 0, scrim) centred with flex, body in a `ScrollView` | stack.09, form.11, routing.md ("Modal hides the page") |
| `.delete-account small` (no size of its own) | 14 / 1.2 = 11.67 (user agent `font-size: smaller`) | |
| Tables (`table-layout: auto`, `min-width: 740px` / `660px` in a scrolling box) | horizontal `ScrollView`; column widths computed by `autoTable.tsx` from strings measured on the phone | form.10 (measuring method); no table rule (PORT-LOG.md) |
| `.gad-sort-indicator` U+2195 (up down arrow) (aria-hidden, drawn) | `Text` with `aria-hidden` | a11y.05 |
| `.pagination span` built from JSX pieces | one `Text`, pieces joined as written | text.12 |
| Doughnut centre (aria-hidden, drawn) | hidden `View` with two `Text` | a11y.05 |
| Chart canvases (`role="img"`, `aria-label`) | `Svg` with `accessibilityRole="image"` and the same label | no canvas rule (PORT-LOG.md) |
| Dates and numbers (`Intl`, `en-US`, UTC) | `src/format.ts`, by hand from the date parts | determinism.07 |
| `crypto.randomUUID()` for new records | a counter id when `crypto.randomUUID` is missing | determinism.08 |
| Frozen clock, seeded random | `src/determinism.ts` (the pack's snippet) from `index.ts` before `expo-router/entry` | determinism.01, determinism.02 |

## Not ported, or not measured

- Hover styles (`:hover`), focus rings, keyboard navigation of the select and the column menu, the skip link's focus behaviour (tw.09: at rest only).
- Animations and transitions (`motion.css`, the spinner, chart.js animation) (determinism.04, pre-port.07).
- Drag and drop of the widgets (HTML drag events); the drag strips and handles are drawn and the arrows reorder.
- Chart tooltips (hover).
- Right-to-left layout for Arabic: the strings switch, the direction does not.
- CSV download: the CSV text goes to the share sheet instead of a file.
- The REST provider is copied but untested (the captured build is demo mode).
- The open state of the select panels and the column menu is not in any registered state.
