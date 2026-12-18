---
when: phase=port|fix, mode=app, area=navigation|routing
level: should
check: review
evidence: packs/react-web-to-expo/examples/notes-expo/app
---
# Routing: react-router to Expo Router

Evidence: second sample, [notes-expo](../examples/notes-expo) (a port of a Vite + React 19 + react-router-dom 7 notes app with
five routes), seven states captured and compared on a phone. See [proof/README.md](../proof/README.md).
`routing.13`: the ninth sample's [run](../proof/admincore/run/README.md). `routing.10` to `routing.12`: the [Expo Router navigation](https://docs.expo.dev/router/basics/navigation/) reference, the sixth sample's [log](../examples/guarita-log-expo/PORT-LOG.md) point 9 and the fifth sample's [header](../examples/gymlog-expo/src/header.tsx). Navigation itself is **not measured**: every state so far started from a deep link.

| id | react-router (web) | Expo Router (port) | Why |
|---|---|---|---|
| routing.01 | `<Route path="/" element={<NoteList/>}/>` | `app/index.tsx` | One file per route. |
| routing.02 | `<Route path="/new" .../>` | `app/new.tsx` | |
| routing.03 | `<Route path="/:id" element={<NoteLayout/>}>` with children `index` and `edit` | `app/[id]/_layout.tsx`, `app/[id]/index.tsx`, `app/[id]/edit.tsx` | A layout route with children becomes a folder with `_layout.tsx`. |
| routing.04 | `useParams()` | `useLocalSearchParams()` | |
| routing.05 | `<Outlet context={note}/>` and `useOutletContext()` | A React context provided in `_layout.tsx` and read by a `useNote()` hook | Expo Router has no outlet context. |
| routing.06 | `<Navigate to="/" replace/>` and `<Route path="*">` | `<Redirect href="/"/>` in `app/+not-found.tsx` and in the layout when the id is unknown | |
| routing.07 | `navigate('/', { replace: true })`, `navigate('..')` after a save | `router.replace('/')` | The web uses a relative `..` from the form route; spell the target out. |
| routing.08 | `<Link to="/new"><Button/></Link>` | `<Link href="/new" asChild><Pressable accessibilityRole="link"><Button onPress={() => router.push(href)}/></Pressable></Link>` | See below. |
| routing.09 | `BrowserRouter` and page transitions | `Stack` with `headerShown: false`; `animation: 'none'` in test builds | The web driver turns animations off; slide transitions would otherwise be captured half way. |
| routing.10 | `navigate('/new')`, `<Link to="/new">` (forward) | `router.push('/new')`, with a leading slash | `push` adds a screen, so the system back button returns, as the browser's does. |
| routing.11 | A "back" or "home" button that calls `navigate('/')` | `router.navigate('/')` or `router.dismissTo('/')` | `push` would stack a second copy of the same screen, with fresh state. A button that calls `navigate(-1)` is `router.back()`. |
| routing.13 | A web source tree with `src/app/` (helpers, context, guards) | Keep the routes in `app/` and put the helpers anywhere else (`src/lib/`, `src/state/`); never create a folder named `src/app` in an Expo Router port, and before you finish check that `app/index.tsx` (or a group's `index.tsx`) is the route for `/` | Expo Router takes `src/app` as the routes folder when it exists, so `app/` is ignored and the first screen is "Unmatched Route". `tsc` and `expo export` do not see it. Ninth sample (run 50148417059): every launch of the port opened "Unmatched Route"; Metro's log listed each helper as a route without a default export. |
| routing.12 | A layout with a header or tab bar around `<Outlet/>` | The header in `app/_layout.tsx` around `<Stack/>` or `<Slot/>`, the active item from `usePathname()` | One header for all screens, as on the web. Compare `pathname` with the same rule the web's `NavLink` uses (`end` is an exact match). |

## What the compare showed

- **Link wrapping a button.** `<Link><Button/></Link>` is two accessibility nodes on the web (link and button, same name). A port that
  puts `accessibilityRole="link"` on the outer Pressable draws it as a clickable `android.view.View`; `uiautomator` has no link role,
  so the compare reports `role: "Create Note" is a link in the original and a button in the port` on every such control. This is the
  only finding left on the faithful port; see the proof for the numbers. It cannot be fixed in the port.
- **A nested Pressable swallows the touch.** An outer `Link asChild` Pressable with an inner Pressable that has no `onPress` navigates
  nothing: give the inner button the navigation itself (`router.push`).
- **`Modal` hides the page behind it from `uiautomator`.** React Native's `Modal` is a separate Android window, so the dump contains only
  the dialog and every control of the page behind it is reported missing (the web keeps the page in its accessibility tree). Draw the
  dialog as an absolutely positioned overlay in the same screen (`StyleSheet.absoluteFill`) when the state is meant to be compared.
- **Nothing else about routing was visible to the compare.** URL, history and deep links are not compared at all; only the
  screen reached by tapping through is.
