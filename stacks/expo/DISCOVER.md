---
when: phase=discover
evidence: examples/nextjs-realworld-expo
---
# Expo and React Native: discover

> Quotes: copy every `quote` from the file you read in the project you are porting, and give its `file` and `line`. The examples here quote other projects' files: they show the shape, never copy them. `rwa validate` opens each cited file at that line; a quote it cannot find is an invented fact.

One `stacks[]` entry of `.rewrite-anything/discovery.json` per app, Expo or bare React Native, kind `mobile-app`.

## run.01 Take run from package.json and a release build from the native tooling
- level: must
- check: G2

Quote `scripts.start` for `run`. Put the release build in `build`: `npx expo run:android --variant release` (Expo), else the release mode of the `android` or `ios` script.
Do: `"run": {"command": "npm start", "evidence": {"file": "package.json", "quote": "\"start\": \"expo start\""}}`.
Don't: record a dev build as the one the proof captures; the dev menu and LogBox draw over screens.

## screens.01 List screens with rwa inventory, then read the router
- level: must
- check: G1

Run `rwa inventory <app dir>`, set `surface.source: "rwa-inventory"`, confirm each screen in its file and quote it.
expo-router: `app/index.tsx` is `/`, a group such as `(tabs)` is not in the URL, `[slug]` is a parameter, `[...rest]` a
catch-all, `_layout.tsx` is not a screen. Write parameters as `{name}` with a seed sample.
Do: `app/(browse)/article/[slug].tsx` (examples/nextjs-realworld-expo) gives `/article/{slug}`, quote `export default function ArticlePage()`.
Don't: write `/(browse)/article/[slug]`.

## screens.02 Take React Navigation paths from the linking config
- level: must
- check: G1

Each `<Stack.Screen name="Profile" ...>` (or `Tab.Screen`) is a screen; its route is its path in `linking.config.screens`
(`Profile: 'user/:id'` gives `/user/{id}`). A screen with no path keeps its `name` and gets an unknown that blocks scaffold.
Do: quote the `screens` entry of the `linking` object.
Don't: invent a path the linking config does not have.

## links.01 Record the scheme that opens a screen
- level: must
- check: G2

Read `expo.scheme` in app.json or `prefixes` in `linking`. G2 opens the first route as `<scheme>://<route>`.
Do: quote `"scheme": "conduit"` (examples/nextjs-realworld-expo/app.json); open with `xcrun simctl openurl booted conduit://`.
Don't: assume the scheme is the app name.

## auth.01 Find the provider that holds the session
- level: must
- check: G1

Search `signIn`, `expo-secure-store`, `AsyncStorage.setItem` and the API client; take `login` from the request it sends.
Do: quote `signIn: (email: string, password: string) => Promise<void>;` (examples/nextjs-realworld-expo/src/auth.tsx).
Don't: set `kind: "none"` because the first screen shows no form.

## seed.01 Record where each screen's data comes from
- level: must
- check: G1

app.discover.02 applies. Look for `expo-sqlite`, AsyncStorage, MMKV and an API host in `EXPO_PUBLIC_*` names (`env`).
Do: env `EXPO_PUBLIC_API_URL`, quoting `process.env.EXPO_PUBLIC_API_URL` (examples/nextjs-realworld-expo/src/api.ts).
Don't: write the variable's value, or invent a seed script; no seed is a blocking unknown.

Finish: `rwa validate .rewrite-anything/discovery.json` (no `error`), then `rwa start --check`.
