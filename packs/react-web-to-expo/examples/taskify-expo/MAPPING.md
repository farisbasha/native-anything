# MAPPING: Taskify (web) to taskify-expo

Original: [nadeeem1/project-roadmap](https://github.com/nadeeem1/project-roadmap) at `dbbb5ff5a6d2c542203d7357886fbead82221fb7` (MIT, `LICENSE-original`).
Vite, React 19, react-router-dom 7, Tailwind CSS 4, zustand, lucide-react, date-fns. Port: Expo SDK 58, Expo Router, the same zustand
store, date-fns and lucide (`lucide-react-native` on `react-native-svg`). Numbers come from the web captures of the 14 states of
`proof/taskify/flow.json` (Chrome, 384 x 762 dp). Nothing here was checked against a native capture: none was made (see PORT-LOG.md).

## Routes and frame

| Web | Native | Rules |
|---|---|---|
| `BrowserRouter` + `<Route element={<AppLayout/>}>` with six routes | `app/_layout.tsx` (`Stack`, `headerShown: false`, `animation: 'none'`), `app/index.tsx`, `app/projects/index.tsx`, `app/projects/[id].tsx`, `app/tasks.tsx`, `app/analytics.tsx`, `app/settings.tsx` | routing.01-03, routing.09 |
| `useParams()` in ProjectDetail | `useLocalSearchParams()` | routing.04 |
| `navigate('/projects')`, "View all", "Back to Projects", NavLink | `router.navigate(...)` (no second copy of a screen); cards open details with `router.push` | routing.10, routing.11 |
| `NavLink` active class (`end` on "/") | `usePathname()` with the same match; `accessibilityState.selected` for the web's `aria-current="page"` | routing.12 |
| AppLayout `div.flex.h-screen`: overlay sidebar, `main`, toasts | Root view padded by the top and bottom insets; inside it, in DOM order: `SidebarOverlay`, `Stack`, `PortalHost` (dialogs), `ToastContainer` | pre-port.08 |
| `main > div.overflow-y-auto` with a `sticky top-0` Header inside | `src/screen.tsx`: Header outside one vertical `ScrollView` per route (content `px-4 py-6`, `space-y-*` as `rowGap`) | stack.08, tw.07 |
| Status tabs `flex gap-1 overflow-x-auto` (wider than the phone) | A horizontal `ScrollView` (not the main scroller) | stack.08 |

## Theme, type, icons

| Web | Native | Rules |
|---|---|---|
| Tailwind 4 palette (`oklch`) | `src/theme.ts`: the hex values the web tree lists (slate-500 `#62748e`, indigo-600 `#4f39f6`, ...); translucent ones as `rgba` (`bg-white/95`, `bg-black/40`, `bg-white/20`), project colour + `20` as 8-digit hex | tw.01, tw.06 |
| `p-5`, `gap-4`, `h-9`, `space-y-8` | `n x 4` dp | tw.02, stack.05 |
| `text-xs` ... `text-3xl`, `text-[10px]` | `type.*`: size and line height together (10/15 inherits the body's 1.5) | tw.03, layout.03 |
| `font-medium/semibold/bold` | `fontWeight` '500' / '600' / '700' | tw.04, layout.04 |
| `rounded-md/lg/xl/2xl/full` | 6 / 8 / 12 / 16 / 9999 | tw.05 |
| `uppercase tracking-widest` ("Menu"), `uppercase tracking-wide`, `tracking-tight` ("Taskify"), `capitalize` ("list", "board") | Source string + `textTransform`; `letterSpacing` 1.0, 0.25, -0.4 | text.07, text.08 |
| `sm:`, `lg:`, `hover:`, `group-hover:`, `dark:` variants | Phone-width, at-rest classes only (`sm:hidden` "Create new" is drawn, `hidden sm:flex` "New Task" is not) | tw.09 |
| Inter from Google Fonts (400-700) | Inter bundled from `@expo-google-fonts/inter` through the `expo-font` plugin (Android xml family "Inter" with four weights) | none (PORT-LOG 4) |
| lucide `<svg>` icons (`aria-hidden`) | `Icon` in `src/ui.tsx`: the same lucide icon at the same size and stroke colour, in a `View` with `aria-hidden` | none (PORT-LOG 1) |

## Text structure and controls

| Web | Native | Rules |
|---|---|---|
| Block texts (labels, values, headings, descriptions) | One `Text` each; `h1/h2/h3` with `accessibilityRole="header"` | text.01, text.03, a11y.03 |
| `{done}/{n} tasks done`, `{count} task{s}`, `#{tag}`, `{progress}%` | The same JSX expressions inside one `Text` (no spaces typed between the parts) | text.06 (PORT-LOG 3) |
| Analytics `{count} <span class="text-xs text-slate-400">({pct}%)</span>` | One `Text` with a nested `Text` | text.02 |
| `line-clamp-2` descriptions | `numberOfLines={2}` | none |
| `<button>` with icon + text | `Pressable` `accessibilityRole="button"` with the web's name as `accessibilityLabel`; icon and `Text` inside | a11y.01, a11y.02, text.05 |
| Dashboard project card (`<button>` holding blocks) | `Pressable` named "W Website Redesign 1/5 tasks done 20%" (blocks joined by spaces, inline parts not) | a11y.02 |
| Tab "All" + count span | `Pressable` named "All 4", `Text` "All" and the count in its own pill `View` | text.04, text.05 |
| `NavLink` (`<a>`) | `Pressable` `accessibilityRole="link"` | routing.08 |
| `opacity-0 group-hover:opacity-100` "Task actions"/"Project actions" | `accessible={false}`, opacity 0.01: icon listed, button not, as in the web tree | none (PORT-LOG 2) |
| Colour buttons `aria-pressed` | `accessibilityState={{ selected: true }}` on the chosen one; the 3 px outline as an absolute bordered view | none (PREREG: a pressed toggle is selected or checked in the port) |
| Project name + status badge (two inline-blocks on one line, wrap for "Q1 Marketing Campaign") | A wrapping row; each item in a 24 dp line box, name 3 dp and badge 5 dp below the line top (from the rects) | stack.03, stack.05, text.11 by analogy |
| "↓" in the sort button | Kept as a `Text` (not an icon glyph range) | layout.09 |

## Forms

| Web | Native | Rules |
|---|---|---|
| `Input` with `<label>` ("Project Name *", "Task Title *", "Tags") | `Text` label above a `TextInput` (38 dp), `accessibilityLabel` = label, placeholder with `placeholderTextColor` slate-400 | form.01, form.02, form.07 |
| Search inputs (placeholder only, left icon) | `TextInput` named by the placeholder, icon absolute at 12 dp, `paddingLeft: 36` | form.03, form.07 |
| `<textarea rows=3 min-h-[80px]>` | Multiline `TextInput`, 80 dp | form.01 |
| `<select>` (form fields and filters) | `TextInput` showing the current option (37 dp), named by label / `aria-label`, not `editable={false}`; a transparent `accessible={false}` Pressable opens the options | form.05 (PORT-LOG 13) |
| Filter selects `w-auto min-w-[...]` | Widths from the rects: 200, 117, 111, 130 | form.08 |
| `<input type="date">` | Text field for yyyy-mm-dd named "Due Date" | form.05 (PORT-LOG 14) |
| Validation on submit ("Project name is required.", "Task title is required.") | Same `Text` under the field, same condition (submit), red-400 border | form.09 |
| `autoFocus` on the first field | Not ported | none (PORT-LOG 12) |

## Overlays

| Web | Native | Rules |
|---|---|---|
| `Modal` (fixed, black/40 + `backdrop-blur-sm`, centred panel, `max-h-[90vh]`) | Absolute overlay through `Portal` into the root host, panel `maxHeight: '90%'`, body in a `ScrollView`; blur not ported | routing.md "Modal hides the page" (PORT-LOG 11) |
| Mobile sidebar overlay (`fixed inset-0 z-40`, `w-64`) | Absolute overlay first in the root, 256 dp panel | routing.md, stack.08 |
| Toasts `fixed bottom-4 right-4 w-80`, gone after 4 s | Absolute view, 320 dp, same timer in the store | none |

## Data and determinism

| Web | Native | Rules |
|---|---|---|
| zustand `persist` to `localStorage` | The same store, `createJSONStorage(() => AsyncStorage)` | pre-port step 3 |
| Seed data, `types`, `formatDate`, `generateId`, `taskUtils` | Copied unchanged | pre-port step 3 |
| Driver's frozen clock and seeded random | `snippets/determinism.ts` copied unchanged to `src/determinism.ts`, installed by `src/boot.ts`, imported first in `index.ts` before `expo-router/entry`; `reseed()` on every path change; `EXPO_PUBLIC_RWA_FRESH=1` clears AsyncStorage | determinism.01-03, determinism.06 |
| `date-fns` `format` in the driver's zone | Same library; the hosted run is UTC | determinism.07 |
| Settings "Reset" (`localStorage.removeItem` + reload) | Remove the key and put the seed back in place | none |
| Settings "Export" (Blob download) | Share sheet with the JSON, same toast | none |

## Not ported, or not measured

- Dark mode: toggle, labels and main surfaces ported; badges and toasts keep their light colours. No state uses it.
- `backdrop-blur-sm`, `shadow-*`, hover and focus rings, CSS transitions and toast animation.
- Inter's `font-feature-settings: 'cv11', 'ss01'`.
- The native option list of selects, the date field's picker and the share sheet are not in any state.
- The edit forms open empty, as in the original (state taken at mount): kept.
- iOS, scrolling other than the two flow offsets, behaviour beyond the flow: not measured.
