---
when: phase=scaffold|port|fix
evidence: examples/nextjs-realworld-expo
---
# Expo: arriving (the port is Expo)

## setup.01 Give every original route its own expo-router file
- level: must
- check: G10

Keep the original's path: `/article/:slug` becomes `app/article/[slug].tsx`, a layout route a folder with
`_layout.tsx` (packs/react-web-to-expo/mappings/routing.md).
Do: `app/(browse)/article/[slug].tsx` for `/article/{slug}`, as in examples/nextjs-realworld-expo.
Don't: switch screens by state inside one file; no link opens them.

## setup.02 Set a scheme in app.json
- level: must
- check: G10

Every screen opens as `<scheme>://<path>`, so `expo.scheme` exists before the first capture.
Do: `"scheme": "conduit"` (examples/nextjs-realworld-expo/app.json).
Don't: rely on the `exp://` URL of Expo Go.

## setup.03 Turn screen transitions off in test builds
- level: must
- check: G10

Read a test-build variable in the root layout and pass `animation: 'none'` to the `Stack`.
Do: `const animation = process.env.EXPO_PUBLIC_RWA_FRESH === '1' ? 'none' : 'default';` (examples/nextjs-realworld-expo/app/_layout.tsx).
Don't: capture while a slide is half way.

## setup.04 Freeze the clock and clear storage in test builds
- level: must
- check: G9

`installDeterminism()` reads `EXPO_PUBLIC_RWA_NOW`; `EXPO_PUBLIC_RWA_FRESH=1` clears AsyncStorage at start
(packs/react-web-to-expo/mappings/determinism.md). The seed then writes what the original gets.
Do: call `installDeterminism()` at the top of `app/_layout.tsx`.
Don't: leave the hooks on in a build users get.

## setup.05 Restart Metro after every edit when it runs with CI=1
- level: should
- check: review

`CI=1` turns file watching off and Metro serves the old bundle; examples/nextjs-realworld-expo/gate/metro.sh restarts it.

## setup.06 Capture a build without the dev overlay
- level: should
- check: review

Build with `npx expo run:android --variant release` or `npx expo run:ios --configuration Release`. `EXPO_PUBLIC_*`
values are inlined when the bundle is built, so set them first. The samples captured a Metro dev build with `CI=1`;
write which one you used in `MAPPING.md`.

## setup.07 Load fonts before the first screen draws
- level: should
- check: review

Load bundled fonts with `useFonts` from `expo-font` and render nothing until they are ready, or use the system font
as the samples do. A capture taken earlier shows the fallback face.
