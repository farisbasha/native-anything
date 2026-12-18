# FitPulse: web to Expo mapping

Original: FitPulse (React 18, react-router-dom 6, Vite 5, plain CSS, recharts, lucide-react), MIT (`LICENSE-original`).
Port: Expo Router, React Native 0.88, `packs/react-web-to-expo`. States: `proof/fitpulse/flow.json` (13).
Rule ids are short for `react-web-to-expo/<id>`. "No rule" rows are gaps of the pack; the port log says what was done.

Every number in the port comes from the original's CSS, theme, markup or data, or from a pack rule (CSS px = dp,
`stack.05`; rem = 16, `layout.02`). The one exception is listed under "Open gaps".

## Structure and routing

| Web | Expo | Rule |
|---|---|---|
| `main.jsx`, `App.jsx`: providers Theme > Toast > Auth > Store, `BrowserRouter` | `app/_layout.tsx`: the same providers in the same order, one `Stack` without header or animation | `routing.01`, `routing.09` |
| `<Route path="/login">`, `<Route path="/register">` with `user ? <Navigate to="/"/>` | `app/login.tsx`, `app/register.tsx` with `<Redirect href="/"/>` | `routing.06` |
| `<Route element={<Protected><Shell/></Protected>}>` and its nine children | `app/(app)/_layout.tsx` (draws the login page in place when signed out, then the shell) and one file per route; `app/(app)/index.tsx` is `/` | `routing.03`, `routing.12`, `routing.13` |
| `<Route path="*" element={<NotFound/>}>` | `app/(app)/[...missing].tsx` | `routing.06` |
| `navigate('/session')`, `<NavLink>` | `router.navigate(...)` / `router.push(...)` with a leading slash | `routing.10`, `routing.11` |
| Shell: off-canvas sidebar opened by "Menu", sticky topbar, scrolling content | `src/components/Layout.tsx`: the topbar outside the scroll view, the sidebar as an overlay in the same screen | `stack.08`, `stack.09`, `routing.12` |
| Active `NavLink` (`aria-current="page"`) | Active look only, no `accessibilityState` | `a11y.07` |
| Sidebar while closed (its texts visually hidden on the web) | Accessibility labels, no visible `Text` | `a11y.06` |
| Dialogs (`.modal-backdrop`, `.modal`) and toasts (`position: fixed`) | Overlays in the same screen (`OverlayHost`), never a `Modal` | `stack.09`, routing "Modal hides the page" |
| Session's exercise picker body (`max-height`, scrolls) | A `ScrollView` with the same maximum height | `form.11` |

## Theme, text and layout

| Web | Expo | Rule |
|---|---|---|
| CSS variables of `theme.jsx` / `base.css` (light, dark, midnight, sepia, system; six accents; `--radius` 14) | `src/lib/theme.tsx` with the same names; `color-mix(in srgb, ...)` computed per channel | `tw.*` not used (plain CSS); `stack.05`, `layout.02` |
| Plus Jakarta Sans 400 to 800 from Google Fonts | `@expo-google-fonts/plus-jakarta-sans`, the same faces | `layout.03` |
| `line-height` as a factor, `letter-spacing` in em, `text-transform` | `font(size, weight, lineHeight, letterSpacing)` helper; `textTransform` | `layout.03`, `text.07`, `text.08` |
| Inline runs (`<span>` inside a block) | One `Text` with nested `Text` | `text.02` |
| A text with a link after it (`p.center`) | The text and the link as two controls in a wrapping row | `text.05` |
| `clamp(1.9rem, 3.2vw, 2.8rem)` and other `vw` sizes | Evaluated at 384 dp | `layout.02` |
| Page top below the status bar | Root padded by the safe-area insets | `pre-port.08` |

## Forms and controls

| Web | Expo | Rule |
|---|---|---|
| `<button>`, icon + text | `Pressable` with `accessibilityRole="button"` and the web's name as `accessibilityLabel` | `a11y.01`, `a11y.02` |
| `<h1>`..`<h3>` | `Text` with `accessibilityRole="header"` | `a11y.03` |
| `<label>` above an `<input placeholder>` | A label `Text` and a `TextInput` with the placeholder; name = placeholder | `form.01`, `form.02` |
| No `::placeholder` rule | `placeholderTextColor` = Chrome's default `#757575` | `form.07` |
| `<input type="checkbox">` with text (`.check`) | `Pressable` role `checkbox` with `accessibilityState.checked`, Chrome's 13 x 13 box | `form.06` |
| `.switch` checkbox (42 x 24 pill, 18 knob at 3, moved 18) | The same pill drawn as views, role `checkbox` | `form.06` (role), sizes from `base.css` |
| `<select>` | A read-only field showing the chosen option | `form.05` |
| `required`, `minLength`, `type="email"` checked by the browser before submit | The same checks in the same order, the bubble's text with `Alert.alert` (not compared) | `form.09` |
| "Passwords do not match" after submit | `Text` in an error box where the web has it, same condition and string | `form.09` |
| `confirm()` (discard a workout, delete all data) | `Alert.alert` with Cancel / OK (no state reaches them) | `form.09` (not compared) |

## Data and determinism

| Web | Expo | Rule |
|---|---|---|
| Frozen clock and seeded `Math.random` of the web driver | `installDeterminism()` in `src/boot.ts`, imported before `expo-router/entry`; `reseed()` at every path change | `determinism.01`, `determinism.02` |
| Empty `localStorage` at every state | AsyncStorage cleared at start in test builds; nothing drawn before storage has loaded | `determinism.03`, `determinism.06` |
| `toLocaleDateString` / `toLocaleString` with `'en-IN'` and `'en'`, in UTC | Formatted by hand from the UTC parts | `determinism.07` |
| `crypto.subtle.digest('SHA-256')` for the local password hash | A pure TypeScript SHA-256 (`src/lib/sha256.ts`); Hermes has no `crypto.subtle` | `determinism.08` (same kind of gap) |
| `localStorage` | AsyncStorage, preloaded into memory before the first screen | `determinism.06` |
| Data, store logic, password strength, formatting | Reused as TypeScript, unchanged in behaviour | SKILL.md method step 3 |

## Without a pack rule (see PORT-LOG.md, "Where the pack had no rule")

| Web | Expo |
|---|---|
| recharts (SVG) charts | Small `react-native-svg` drawings with recharts' defaults (`src/components/Charts.tsx`) |
| `<table>` with automatic layout | `AutoTable`: CSS 2.1 automatic table layout from measured texts; measured again when the rows change |
| `<input type="range">` | A track and thumb drawn by hand, role `adjustable` |
| The browser keeps a focused field above the soft keyboard | `KeyboardScroll`: shrinks by the keyboard's overlap (window coordinates) and scrolls the focused field into view if needed |
| History's CSV download | The share sheet with the same CSV text |
| `navigator.vibrate(300)` at the end of a rest | Not ported |

## Out of scope (pre-port.07)

- `:hover` styles, CSS transitions and the 18 `@keyframes` animations (among them `float` for the hero cards, `shake` for
  the auth card, `toastIn`, `modalIn`, `confetti`): the port draws the end state; animations are off for the check
  (`determinism.04`).
- `backdrop-filter` (topbar 14 px, dialog scrim 4 px, the auth logo box 6 px, the floating hero cards 10 px, which are hidden at this width) and `filter: blur(50px)` (hero blobs): no
  tested mapping in the pack (SKILL.md); the backdrop colours are drawn, the blur is not.
- Layouts wider than the phone. The four `@media (max-width: ...)` rules (1000, 960, 860, 600 px) all apply at 384 dp
  and are ported (one-column auth page, off-canvas sidebar, one-column grids); the wide layouts they replace are not.
- `window.matchMedia('(prefers-color-scheme: dark)')` for the System theme: `useColorScheme()`; dark mode is not measured.
- Print, keyboard shortcuts, the browser's own validation bubble (not in the page).
