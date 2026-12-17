# guarita-log-expo: mapping

Port of [joaoaquino-dev/guarita-log](https://github.com/joaoaquino-dev/guarita-log) at `95ae2cdb36581f5d9dec592198331c8f79436f62` (MIT; Vite, React 19, Tailwind 4, react-router-dom 7, no backend). Three routes, one screen each, written against the web capture only (`g-web-roboto/{home,new-shift,history}.tree.json` and `.png`, read with `snippets/web-outline.mjs`) and the original's source for the class names: `/` (`app/index.tsx`), `/new-shift` (`app/new-shift.tsx`), `/history` (`app/history.tsx`). Layout numbers are Tailwind 4 values (spacing step 4 dp, text-base 16/24, text-4xl 36/40, text-2xl 24/32, text-xs 12/16) checked against the web tree rects. No phone capture was used or exists.

States (flow.json of the pre-registration): home, new-shift, history, each from a fresh deep link, all with empty storage. Only the empty-storage branch of Home and History is ported (the app has no data in these states).

| Original | Port | Rule | Why |
|---|---|---|---|
| `Routes` with `/`, `/new-shift`, `/history` | `app/index.tsx`, `app/new-shift.tsx`, `app/history.tsx` | routing.01, routing.02 | one file per route; scheme `guarita-log-expo` so deep links reach each |
| `BrowserRouter` transitions | root `Stack`, `headerShown: false`, `animation: 'none'` | routing.09 | web driver has animations off |
| `navigate("/new-shift")`, `navigate("/history")` | `router.push` | routing.07 (by analogy, the pack has no row for forward navigation) | behaviour only, not measured |
| `navigate("/")` (Voltar buttons) | `router.navigate('/')` | routing.07 (by analogy) | same |
| root `div.bg-gray-900.flex.flex-col.items-center.min-h-screen.p-4` | `Page`: `View` flex 1, `alignItems: 'center'`, padding 16, bg `#101828`; the root layout pads the top by the safe-area inset | pre-port.08, stack.01 | the web page starts below the status bar; the first item is at y 16 |
| `<h1>` text-4xl bold | `Text` `accessibilityRole="header"`, 36 / 40, weight 700, white | a11y.03, layout.02, layout.03 | line-height as an absolute number |
| Home `<header class="text-center mb-8">` | `View` `alignItems: 'center'`, `marginBottom: 32`, holding two separate `Text` | text.01, text.03, stack.01 | h1 and p are blocks of their own (no `spanOf` in the tree); they stack |
| Home h1 `font-extrabold tracking-tight` | `fontWeight: '800'`, `letterSpacing: -0.9` (-0.025em of 36) | layout.04, layout.02 | weight 800 kept in code; em to dp |
| Home p `text-xs font-semibold tracking-widest uppercase text-blue-500 mt-4` | `Text` 12 / 16, weight 600, `letterSpacing: 1.2`, `textTransform: 'uppercase'`, colour `#2b7fff`, `marginTop: 16`; the string stays "Passagem de Plantão" | text.06, layout.02, layout.03 | the tree lists the source string, the screen draws capitals; no rule for text-transform or tracking in the pack |
| Home card `div.bg-gray-800.p-4.rounded-lg.mb-4` | `View` bg `#1e2939`, padding 16, radius 8, `marginBottom: 16`, as wide as its content (no stretch: the parent centres) | stack.01, stack.05 | tree rect x 29.8, w 324.3 |
| card h2 `font-bold text-2xl` | `Text` role header, 24 / 32, 700 | a11y.03, text.01 | a block of its own |
| card p "Nenhum registro encontrado" (no `!`) | `Text` 16 / 24 | text.01, text.06 | exact string; differs from History's string on purpose |
| buttons box `div.flex.flex-col.gap-3.mt-2`, each `button.mt-4.w-full` | `View` `marginTop: 8`, `rowGap: 12`; each `Button` `marginTop: 16` | stack.02 (column), stack.05 | tree: y 248 and 324; 296 + 12 + 16 = 324 |
| `<button class="bg-blue-500 px-6 py-3 rounded-md">` | `Pressable` role button, `accessibilityLabel` = the text, padding 12 / 24, radius 6, bg `#2b7fff`, one `Text` 16 / 24 | a11y.01, layout.13 (pattern), text.05 | 48 dp high; width is the widest button, the buttons stretch inside their box |
| History `div.w-full.mt-4` holding the p | `View` `alignSelf: 'stretch'`, `marginTop: 16` | stack.01 | h1 bottom 56 + mb 16 + mt 16 = 88 |
| History p "Nenhum registro encontrado!" | `Text` 16 / 24 | text.01 | |
| History button "Voltar ao início" | `Button`, padding 12 / 16, bg `#4a5565` | a11y.01 | |
| New-shift `<input placeholder="Seu nome" class="text-center w-full p-3 bg-gray-700">` in `div.mt-2` | `TextInput` placeholder and `accessibilityLabel` both "Seu nome", width 244 and height 48 (tree rect), padding 12, radius 8, bg `#364153`, text centred, placeholder colour `#99a1af`, no `Text` | form.03, form.02, stack.05 | the web div shrinks to the input's default width; the width is copied from the rect |
| `<ul class="bg-gray-800 p-4 rounded-lg w-full mt-4">` | `View` bg `#1e2939`, padding 16, radius 8, `marginTop: 16`, as wide as the widest li | stack.01 | tree list rect y 128, h 312 |
| `<li class="flex items-center gap-2 py-2">` checkbox then the name | row `View`: `flexDirection: 'row'`, `alignItems: 'center'`, `columnGap: 8`, `paddingVertical: 8`; one `Text` per name | stack.02, text.03, text.01 | web: checkbox and text in one row (same y); 40 dp per row |
| `<input type="checkbox">` | `Pressable` 13 x 13, white box, grey border, radius 2, `accessibilityRole="checkbox"`, `accessibilityLabel="on"`, `accessibilityState.checked` | a11y.01 (by analogy), form.04 (by analogy); no rule for checkboxes | the web tree names it "on" (the default value). The native glyph is unmeasured (PREREG) |
| seven item names, exact | `DEFAULT_EQUIPMENT` in `new-shift.tsx` (data file reused, `checked` is state) | pre-port step 3 (reuse data) | |
| `<textarea placeholder="Ocorrências/Observações" class="w-full p-3 min-h-24">` in `div.w-full.mt-4` | multiline `TextInput`, placeholder and `accessibilityLabel` "Ocorrências/Observações", height 96, padding 12, top-aligned; wrapper `View` `alignSelf: 'stretch'`, `marginTop: 16`, height 103 | form.03, form.02, stack.05 | the textarea is inline-block: its web div is 103 dp (96 + 7 of line gap), so the buttons start at y 575 |
| `div.flex.gap-2.w-full.mt-4` with two buttons | row `View` `columnGap: 8`, `alignSelf: 'stretch'`, `marginTop: 16`; Voltar `flex: 1`, Confirmar `flex: 2` and weight 700 | stack.02, stack.05, layout.04 | web widths 125.3 and 218.7 |
| `alert(...)` validations | `Alert.alert` with the same two strings | none (behaviour) | not drawn in any state |
| `saveRecord`, `localStorage`, `crypto.randomUUID`, `Date` | not ported; a valid submit only navigates to `/` | pre-port.07, determinism.01 to .03 (not needed) | no data in the states; no clock, no random, no storage on screen |
| `<header>` landmark, `<ul>`/`<li>` roles | plain `View`s | none (no rule for landmarks or lists) | the tree lists them as containers without a name or text |

Out of scope and listed (pre-port.07, done-when.03): the filled history list, validation messages as drawn, typing, ticking, submitting, navigating by tap, scrolling, dark mode, iOS, animation, the native checkbox glyph, the caret and the textarea resize handle.

Fidelity checklist (read against the web trees, no capture): fidelity.01 every string once and none invented (Home 6, New-shift 12 with the placeholders, History 3 texts); fidelity.02 no inline runs in these trees, every text is its own `Text`; fidelity.03 rows only in the equipment items and the button row, stacks elsewhere; fidelity.04 no visible labels, the fields have a placeholder plus `accessibilityLabel`; fidelity.05 button, checkbox and textbox names set; fidelity.06 first item at the top inset + 16 on each page, last item (Confirmar, y 575) by the arithmetic above; fidelity.07 weights 800 (kept as `'800'`), 700, 600, 400 and the colours from the tree; fidelity.08 this table.
