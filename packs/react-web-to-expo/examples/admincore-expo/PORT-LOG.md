# Port log: AdminCore (React web) to Expo

One porting session with the `react-web-to-expo` pack at the judge commit (`53bdd671`), the original's source
(`AliAl-ojeely/admin-core` at `4476552a`, MIT), the registration (`proof/admincore/PREREG.md`, `flow.json`) and web captures of the
original. No emulator, simulator or phone was used: nothing in this port has been captured or compared yet.

**No number in the port was taken from a capture.** The captures (`web-ref/*.png`, `*.tree.json`) were read for structure only: which
texts are runs or blocks, what sits in a row or a stack, which controls exist and what they are named, and whether something is drawn.
Every position, size, gap, colour and string comes from the original's CSS, tokens, markup, data and i18n table, or from a pack rule.
Where neither had an answer, the gap is written below instead of a number.

## Files read

Pack (`packs/react-web-to-expo`): `SKILL.md`, `AGENTS.md`, `pack.yaml`, `checklists/done-when.md`, `fidelity.md`, `per-unit.md`,
`pre-port.md`, `mappings/README.md`, `accessibility.md`, `bootstrap-pages.md`, `determinism.md`, `forms.md`, `layout-and-text.md`,
`routing.md`, `stacking.md`, `tailwind.md` (first 60 lines; the original does not use Tailwind), `text-structure.md`,
`snippets/README.md`, `snippets/determinism.ts`, `snippets/rwa-rn-tree.ts` (the parts that decide what is a text, a control, an image,
a hidden node, a state, and the scroll command), `proof/admincore/PREREG.md`, `proof/admincore/flow.json`, `proof/platform/date-width.txt`,
`proof/platform/select-width.txt`.

Repository: `AGENTS.md`, `docs/rn-tree.md`, the Expo lines of `docs/web-to-expo.md` and `scripts/expo-dev-proof.sh` (how the hosted run
builds the port: `expo prebuild`, `androidPackage`, the environment variables), the coalescing of texts inside controls in
`src/modes/app/structural/compare.ts` (to know whether a button's own Text is compared separately). From `examples/grocery-expo` only
the structure of `index.ts`, `app/_layout.tsx` and `src/utils/storage.ts` (where the determinism import and the tree root go) and the
dependency versions of `package.json` and `app.json`; no number from any example port was used.

Original (`/Users/basha/rwa-local/expogate6/s9/orig`): `package.json`, `index.html`, `LICENSE`; `src/main.tsx`; `src/app/*`
(App, context, branding, storage, useResource, moduleViews, useModuleScope); `src/core/*` (model, config, demo, i18n, analytics,
preferences, publicDemo, version, modules/registry, providers/*, branding/*, widgets/layout, table/engine); `src/components/*`
(Layout, shared, BrandMark, charts/ChartCanvas, charts/palette, forms/FormFields, forms/SelectField, forms/useAsyncForm,
data/DataTable, data/ColumnMenu); `src/features/*` (auth/Login, dashboard/Dashboard, dashboard/DashboardCharts,
dashboard/widgets/WidgetEditor, users/Users, users/UserForm, users/DeleteDialog, activity/Activity, settings/Settings,
settings/BrandingSettings, settings/PublicDemoSettings, access/Access); `src/hooks/useReducedMotion.ts`; `src/styles/*` (tokens,
global, charts, widgets, tables, branding, modules, quality, motion).

Captures (`/Users/basha/rwa-local/expogate6/s9/web-ref`): `snippets/web-outline.mjs` of all 12 trees; `dashboard.png`; in
`dashboard.tree.json` the items of the closed `<details>`, the summary, the doughnut centre, the legend and the time string (to see
their kind, `hidden` flag and spans, and whether the time has a narrow no-break space).

## Commands run

```sh
cp -R <orig>/src/core/. src/core/ ; cp <orig>/LICENSE LICENSE-original ; cp <orig>/src/app/useResource.ts <orig>/src/app/useModuleScope.ts src/app/
cp <orig>/src/components/charts/palette.ts src/components/charts/
cp packs/react-web-to-expo/snippets/rwa-rn-tree.ts src/rwa-rn-tree.ts ; cmp ... (byte-identical)
cp packs/react-web-to-expo/snippets/determinism.ts src/determinism.ts
node packs/react-web-to-expo/snippets/web-outline.mjs <web-ref>/<state>.tree.json   # all 12 states
npm_config_cache=… nice -n 10 lockf -t 3600 …/.heavy.lock npm install --ignore-scripts --no-audit --no-fund
npx tsc --noEmit
npm_config_cache=… nice -n 10 lockf -t 3600 …/.heavy.lock npx expo export --platform android --output-dir /Users/basha/rwa-local/expogate6/port-export
node dist/src/cli.js pack check packs/react-web-to-expo
node dist/src/cli.js agents sync
```

Results are in the section "Checks" at the end.

## What was ported

- All six routes with Expo Router (`app/login.tsx`, `app/(workspace)/{index,users,activity,access,settings}.tsx`, `+not-found`), the
  session guard and the module guard (the `access` module is off by default, so `/access` shows the status page, as on the web).
- Demo sign-in with both accounts; sign-out; theme toggle (light, dark, system with `useColorScheme`); accent colours; language strings.
- Dashboard: stat cards, the join-date bar chart with its 7 / 30 day switch and its data table behind "View chart data", the role
  doughnut and legend, recent activity, the widget editor (show or hide, move earlier or later, reset, cancel, save to storage).
- Users: search, role and status filters, column menu, export (share sheet), sort by column, page size and paging, row and page
  selection, the add / edit form with its validation, the delete confirmation; the data is saved through the original's demo provider.
- Activity log: the same table on the activity records; refresh.
- Settings: appearance, language, branding (accent, reset), about.
- Every control has the web's accessible name, so the flow's taps and typed fields (`Search users…`, `Name`, `Email`) reach all
  12 registered states the way `flow.json` does.

## Pack rules applied

- **pre-port.05 / pre-port.08**: the root is padded by the top and bottom safe-area insets (`app/_layout.tsx`); the web window is the app area.
- **determinism.01, .02**: `src/determinism.ts` is the snippet unchanged, installed from `src/boot.ts`, imported by `index.ts` before
  `expo-router/entry`. **determinism.03, .06**: `src/app/storage.ts` clears its keys with `EXPO_PUBLIC_RWA_FRESH=1` and nothing that
  depends on storage is drawn before it has loaded (`useProviders`). **determinism.07**: dates and numbers formatted by hand
  (`src/format.ts`): "Mar 2, 2026, 9:00 AM", "Feb 26, 2026", "Feb 1". **determinism.08**: `crypto.randomUUID` replaced by a counter
  when missing (`src/core/demo.ts`, the only change to the copied core).
- **routing.01, .02, .06, .07, .09, .10, .11, .12**: one file per route; `<Redirect>` for the guards; `router.replace('/')` after
  sign-in; `Stack` without header or animation; `router.push` for the dashboard links, `router.navigate` for the drawer's NavLinks;
  the topbar and drawer drawn around every workspace screen.
- **routing.md ("Modal hides the page")** and **stack.09**: both dialogs and the drawer are absolute overlays in the screen, centred
  or pinned with flex over the app area; **form.11**: the dialog body is a `ScrollView` with the buttons inside.
- **stack.01 to .03, .05, layout.01, .07**: every flex container of the CSS is a row `View` with the CSS gap; block children stack.
  `flexShrink: 1` where CSS items shrink (React Native's default is 0), so the dashboard's action group wraps inside itself as on the web.
- **stack.08**: the page scrolls in one vertical `ScrollView`; the sticky topbar is outside it; `flexGrow: 1` with the content at
  `flex: 1` puts the footer at the bottom of short pages (`.workspace-main { min-height: 100vh }`).
- **layout.02, .03, text.08**: `clamp()` resolved at 384 dp (h1 23, login h1 24, login card padding 20); every line height is size x
  factor (body 1.5, h1 1.2, h2 1.4, `.button` 1.3, stat 1.25, summary 1.1, doughnut 1.15); letter-spacing in dp from em.
- **layout.04, .05**: weights kept as numbers; shadows as elevation (not compared).
- **text.01 to .03, .12, .13**: runs ("Welcome back, Alex", "Created · Olivia Chen", "3 · 25%", the pagination line) are one `Text`
  with nested `Text`; blocks and flex children are separate `Text`.
- **a11y.01, .02, .04**: `accessibilityRole` on every control, the web's accessible name as `accessibilityLabel` (account options
  "Administrator Full access to sample user management.", "Delete Amelia Hassan", "Move earlier: Total users", "Sort by Name", …).
  **a11y.05**: aria-hidden but drawn texts (avatars, the U+2195 sort arrow, the doughnut centre) stay `Text`. **a11y.06**: the skip link is a label-only
  view. **a11y.07**: the active NavLink has its colours and no state.
- **form.01, .03, .05, .06, .07, .09**: user form labels above their inputs, search field with placeholder and label only, select
  triggers showing their value, checkboxes drawn at the CSS size (16) with Chrome's user-agent margin in the widget editor and the
  accent fill, placeholder colour Chrome's #757575 (the CSS has no `::placeholder` rule), the validation message at the top of the form
  on submit and the browser bubble as an `Alert`.
- **form.10** (method only): widths that come from text are measured on the phone with hidden `Text` and `onLayout`
  (`src/components/data/autoTable.tsx`), never copied.
- **fidelity.01 to .08**: run against every state's outline before writing it (strings, runs, rows and stacks, labels, names); the rows
  of `MAPPING.md` are the result.
- **pre-port.07**: web-only features out of scope listed in `MAPPING.md` ("Not ported").

## Where the pack had no rule, and what I did

1. **A closed `<details>` is in the web tree.** The chart's data table ("Joined" / "Users" and 30 rows) is inside a closed `<details>`:
   Chrome does not draw it (`dashboard.png`), but the web trees of dashboard, nav, customize, customize-scrolled and viewer list its
   cells as texts, at the place they would have if open. The port keeps the original's behaviour (closed, nothing drawn; open on a tap).
   Expect `missing` findings for those texts in those five states. No rule tells a port to draw invisible content, and drawing it
   would not be what a user sees.
2. **`<summary>` is a text on the web, a control in the port.** The web tree lists "View chart data" as a text; the port's summary has
   to be tappable, so it is a `Pressable` (`role` button, `expanded`) and may show as a role or extra-control difference. The
   disclosure triangle (`::marker`) has no size rule: it is drawn as a 7 x 8 border triangle with 6 dp before the text (not from the
   source; the marker is Chrome's own drawing).
3. **Canvas charts.** chart.js draws on a canvas (`role="img"` with an `aria-label`); the pack has no canvas rule and no chart.js port
   exists. The charts are `react-native-svg` drawings of the same data with the same options and colours, and the `Svg` carries the
   canvas's name as an image. Inside the drawing, the axis margins (22 dp for the y labels, 24 below, 8 above) approximate chart.js's
   computed layout; they are not compared (an image's content is not read).
4. **HTML tables with `table-layout: auto`.** No rule. The column widths are computed with the CSS Tables 3 width distribution
   (interpolation between the min-content-specified and max-content guesses; the excess over the max-content guess in proportion to
   max-content), from min- and max-content widths of the port's own strings measured on the phone (`autoTable.tsx`). The fixed first
   column is the CSS `width: 42px`. Not verified on a device.
5. **CSS weights 550 and 650.** React Native accepts only multiples of 100; the port uses 500 and 600 (`theme.ts`, `W`). The web
   draws them with the font it finds (no web font is loaded), so the visible weight may differ.
6. **`aria-pressed`** (period switch, appearance, language and accent options) has no React Native state; none is set (setting
   `selected` would be another state, as a11y.07 found for `aria-current`).
7. **`role="combobox"`** (the select triggers) has no entry in the tree source's role map; the port sets `accessibilityRole="combobox"`
   and expects it to be read as a button.
8. **Font.** The CSS asks for Inter, Segoe UI, Arial and loads none; the port uses the phone's Roboto. Font family is not compared
   (PREREG).
9. **Checkbox corner radius** (2 dp): Chrome's own drawing; form.06 gives size, margin, border and fill, not the radius.
10. **Inline-block and inline-flex content in table cells** (the email, the tags) sits on the cell's strut line on the web; the extra
    descent (well under 1 dp at 12 and 13 px) is not modelled (stack.07 covers a lone inline-block in a block, not a table cell).
11. **Margin collapsing.** React Native has none; collapsed margins are written as their result: login paragraph 24 then options 12
    apart then the note 22 below; the delete dialog's actions take the 15 above them.
12. **Dialog reading order.** On the web the `<dialog>` is in the page before the footer; the port's overlay is drawn after the
    scrolling page, so it comes after the footer in the tree.
13. **Right-to-left.** The Arabic strings switch; the layout direction does not (would need `I18nManager` and a restart).
14. **Drag and drop of widgets.** HTML drag events; not ported (the arrows reorder).
15. **Open select panel and column menu.** Drawn in a transparent `Modal` positioned at the trigger (`measureInWindow`); no registered
    state shows them.
16. **CSV download** (`Blob` and an `<a download>`): the CSV text goes to the share sheet.

## Checks

- `npm install --ignore-scripts`: added 552 packages (one ERESOLVE peer warning). `node_modules` and the lockfile were deleted afterwards.
- `npx tsc --noEmit`: first run 2 errors in `SelectField.tsx` (the `View` ref type and the `measureInWindow` callback); fixed with
  `ComponentRef<typeof View>` and typed parameters. Final run: no output, exit 0.
- `npx expo export --platform android`: `Android Bundled 6485ms index.ts (1274 modules)`, one Hermes bundle (2.8 MB), exit 0.
- `rwa pack check packs/react-web-to-expo` (after removing `node_modules`): FAIL, 1 error, 8 warnings. The error is not in the port:
  `proof/admincore/PREREG.md:101` links `docs/trust/expo-sample9-limits.md`, which does not exist on this branch (the registration was
  committed for me; I did not edit it). The warnings are in other files of the pack, plus "pack is 4.1 MB". Two warnings of mine ("no emoji
  in packs" for the sort arrow written as a character) were fixed by naming the code point.
- Not run: the app itself. No emulator, simulator or phone was used; nothing here has been seen on a device.
