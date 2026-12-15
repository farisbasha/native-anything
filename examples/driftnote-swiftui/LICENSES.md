# Licence checklist: Driftnote (second sample app)

Source: https://github.com/kelvinagyareyeboah/Driftnote, pinned at commit `daccc98c084e329bdb5a4d86e68f7bf20590e1f3`
(Expo SDK 54.0.35, React Native 0.81.5, Expo Router 6). Checked 16 Dec 2026.

Rule: the original source is never vendored into this repo. Only code we wrote (the SwiftUI and Compose ports, seed
scripts, configs) is committed. The original is cloned at the pinned commit by the run-it-yourself steps.

| Part | What | Licence / owner | Used how | OK |
|---|---|---|---|---|
| App code (`app/`, `src/`) | all screens, stores, services | MIT, Copyright (c) 2026 Kelvin Agyare Yeboah ([LICENSE-driftnote](LICENSE-driftnote)); one author in git history (178 + 4 commits, same person) | read as the reference; ports are derivative works, so the notice is kept | yes |
| Repo LICENSE vs GitHub | GitHub shows no SPDX id for the repo | the file is the standard MIT text with a personal copyright line | treated as MIT | yes (noted) |
| Icons in the UI | Feather glyphs through `@expo/vector-icons` (`Feather.ttf` + glyph map) | `@expo/vector-icons` MIT (c) 2015 Joel Arvidsson, (c) 2020 650 Industries; Feather itself MIT (c) Cole Bemis | the ports bundle the same `Feather.ttf` (committed as `assets/Feather.ttf`, MIT, Copyright (c) 2013-2023 Cole Bemis; 55 KB) and the same code point map, so glyph shapes match; no SF Symbols or Material icons substituted | yes |
| `assets/fonts/SpaceMono-Regular.ttf` | Expo template font | SIL OFL 1.1 (Colophon) | only referenced by `components/StyledText.tsx`, which no screen imports; NOT bundled in the ports | n/a |
| Text fonts | `fontFamily: 'System'` (iOS) / `sans-serif-medium` (Android) | system fonts | ports use the platform system font | yes |
| `assets/images/*` (icon, adaptive icon, splash, favicon) | Expo template placeholders | MIT (Expo template, Copyright 650 Industries) | no screen draws them; not copied | n/a |
| `src/components/Illustrations.tsx` | inline SVG paths drawn in code | author's own code (MIT, above) | re-drawn as native shapes in the ports | yes |
| README logo | hot-linked from icons8.com | Icons8 terms, not MIT | never copied | n/a |
| Runtime libraries | expo, react-native, expo-router, zustand, react-native-svg, expo-sqlite, async-storage, reanimated | all MIT (checked in `node_modules/*/package.json`) | only used to build the ORIGINAL for measuring; the ports use no JS | yes |
| Backend / network | none: sync is a local stub (`network.ts`), auth accepts any input and stores it in AsyncStorage | no paid or hosted service, nothing to mock | n/a | yes |
| Our additions | `app.json`: `ios.bundleIdentifier` and `android.package` added for the prebuild (allowed by the pack); no source changes | ours (MIT, same as this repo) | | yes |

Install that reproduces the build: `npm install --legacy-peer-deps` (upstream CI also dropped `npm ci`; the lockfile was
out of sync). `expo prebuild` rewrites the `ios`/`android` script lines in `package.json`; that is expected.

Not covered by this checklist: the Apple/Google platform SDK licences and the system fonts.
