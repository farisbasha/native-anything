# StayNest: React (Vite, react-router) to Expo Router

The original: StayNest (MIT, `LICENSE-original`), a hotel booking demo with sign-in, explore, map, trips, wishlist, insights, host
studio, profile and settings. Its registration: `packs/react-web-to-expo/proof/staynest/PREREG.md` and `flow.json` (15 states).

Every number in the port comes from the original's CSS, JSX or data, or from a pack rule. None comes from the reference captures or a
judge output. Where the pack has no rule, the row says "gap" and `PORT-LOG.md` says what the port does instead.

## Structure

| Web | Expo | Rule |
| --- | --- | --- |
| `App.jsx` routes: `/login`, `/register`, a signed-in `Layout` with `/`, `/map`, `/trips`, `/wishlist`, `/insights`, `/host`, `/profile`, `/settings`, `/hotel/:id`, `*` | `app/login.tsx`, `app/register.tsx`, group `app/(shell)/` with one file per route, `hotel/[id].tsx`, `[...rest].tsx` | routing.01, routing.03, routing.06 |
| `<Navigate to="/login">` when signed out, back to the asked route after sign-in | `(shell)/_layout.tsx` keeps the asked path in the auth context and redirects; the login screen returns to it | routing.06 |
| `Layout` with sidebar, top bar and `<Outlet/>` | `Shell` around `<Slot/>` | routing.12 |
| `BrowserRouter`, page transitions | `Stack` with `headerShown: false`, `animation: 'none'` | routing.09 |
| `navigate(...)`, `<Link>` | `router.push` / `router.navigate`, `Pressable` with the link role | routing.10, routing.11 |
| source tree under `src/` | screens in `src/screens`, never `src/app` | routing.13 |
| Safe area | top and bottom insets as padding on the root frame | pre-port.05, pre-port.08 |
| A page taller than the screen | one `ScrollView` per page (`Page`) | stack.08 |
| Dialogs (`.modal-backdrop`, `.modal`) | an overlay in a portal over the app area, centred, max height 90 % of the measured app area, body scrolls | stack.09, form.11 |
| The top bar (`position: sticky`) | the first child of the shell column, outside the page scroll | stack.10 |
| Sidebar off-canvas below 860px (`transform: translateX(-100%)`) | kept mounted at `left: -248`, opened to `left: 0` with the scrim | a11y.10 |

## Text and boxes

| Web | Expo | Rule |
| --- | --- | --- |
| `rem`, `em` sizes (root 16px, body 15px) | one dp number each (e.g. `.85rem` = 13.6) | layout.02 |
| `line-height: 1.5` (body), `1.2` (headings) | `lineHeight = fontSize x factor` | layout.03 |
| `font-weight` 400 to 800 | numeric `fontWeight` and the matching face | layout.04 |
| `box-shadow` on cards | `elevation` | layout.05 |
| `gap` | `gap` | layout.07 |
| Block children / flex rows | `View` column / `flexDirection: 'row'`, `flexWrap` where the CSS wraps | stack.02, stack.03, stack.05 |
| Inline runs in one block (price and "/ night", "Booking BK... · total") | nested `Text` in one `Text` | text.02, text.04, text.12 |
| Flex container children that are text | separate `Text` | text.03 |
| `text-transform: capitalize` / `uppercase` (badges, table heads) | source string plus `textTransform` | text.07 |
| `letter-spacing: -.01em`, `.04em` | `letterSpacing` in dp | text.08 |
| Emoji in titles ("Wishlist" heart, hero emoji) | kept in the same string | text.13, text.14 |
| The role badge inside the profile line | nested `Text` with background, side padding as no-break spaces | text.11 |
| `<button>` / icon buttons with `aria-label` | `Pressable`, role button, label = web name | a11y.01, a11y.02 |
| `h1`, `h3` | `Text` with role header | a11y.03 |
| Active nav link | no state declared, only the look | a11y.07, a11y.09 |

## Forms

| Web | Expo | Rule |
| --- | --- | --- |
| Inputs with a placeholder and no tied label | `TextInput`, name = placeholder | form.03 |
| `placeholder` colour | `#757575` | form.07 |
| `<select>` (destination, sort, map city, host form) | read-only `TextInput` showing the chosen option, opens a list on press | form.13 |
| `<select>` width from its options (destination) | widest option measured in the field font, rounded up, plus padding, borders and 20 | form.10 |
| `<input type="date">` | `TextInput` with the value as text | form.13 (width: gap, see log) |
| `<input type="checkbox">` | 13 x 13 box with the UA margins, accent fill | form.06 |
| Required fields, email type, pattern (browser bubble) | native alert with Chrome's message | form.09 |
| Border, radius and padding of buttons and fields | as in base.css | form.14 |

## Determinism

| Web | Expo | Rule |
| --- | --- | --- |
| Frozen `Date` 2026-03-02T09:00Z | `determinism.ts` snippet, `EXPO_PUBLIC_RWA_NOW` | determinism.01 |
| Seeded `Math.random` | snippet installed; the app's own ids use a separate seeded stream (gap, see log) | determinism.02 |
| Empty `localStorage` | AsyncStorage cache cleared with `EXPO_PUBLIC_RWA_FRESH` | determinism.03, determinism.06 |
| Animations | not ported | determinism.04 |
| `toLocaleDateString('en-IN')`, `toLocaleString('en-IN')` | own formatters in `src/lib/format.ts` on UTC parts | determinism.07 |
| Ids from random and `Date.now()` | same formula, seeded stream | determinism.08 |
| Toast removed after 3200 ms | same timeout | determinism.09 |

## Out of scope (web-only)

- Print (`window.print()`, `@media print`): the invoice text goes to the share sheet.
- Hover effects, `transition`, keyframe animations (`fade-up`, `pop`, pulsing pins, the count-up of stats, confetti).
- `navigator.clipboard`, the `.ics` download: replaced by the share sheet.
- `backdrop-filter: blur`, radial-gradient backgrounds (map glow, cover dot pattern, page blobs), `filter: drop-shadow` on cover icons.
- Escape key closes dialogs.
- Dragging the range thumb (a press sets the value).

## Gaps (no pack rule)

Listed with what the port does in `PORT-LOG.md`, section "Places where the pack had no rule".
