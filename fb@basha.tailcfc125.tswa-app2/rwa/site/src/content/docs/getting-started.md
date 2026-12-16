---
title: Get started in five minutes
description: Run npx rewrite-anything assess on an app, then read a real parity report. No build needed for the first result.
sidebar:
  order: 1
---

You will get a first result without building anything: a **portability card** for your app, and a look at a real proof you can compare yours against.

## 1. Assess your app (about one minute)

You need Node.js 20 or newer. Point `assess` at a React Native / Expo or React web project:

```sh
npx rewrite-anything assess ../my-expo-app
```

It reads the manifests (nothing is built or run) and prints a card like this one, made from the repository's own test fixture:

```text
│ expo-router-app                                                      │
│ Expo SDK 58, React Native 0.88.1                                     │
│ 5 screens    12 dependencies    0 risky native modules               │
│ ROUGH EFFORT (hands-on hours, one developer)                         │
│   SwiftUI (iOS): M, about 35-75 h. Pack expo-to-swiftui              │
│     (experimental).                                                  │
│   Jetpack Compose (Android): M, about 40-90 h. Pack expo-to-compose  │
│ PACKS FOR THIS SOURCE                                                │
│   expo-to-compose (experimental) to jetpack-compose                  │
│   expo-to-swiftui (experimental) to swiftui                          │
```

Add `--json`, `--md` or `--svg card.svg` to share it. Estimates are rough and never a promise; effort is only estimated for Expo / React Native and React web.

## 2. Look at a real result (two minutes)

Open the [Streakly board](/rewrite-anything/boards/): five screens of a React Native app, each rewritten in SwiftUI, with the original, the port and the diff side by side, and the number of runs it took to turn each one green. Then read the [trust page](/rewrite-anything/trust/) to see how the judge itself is tested.

## 3. Set up the loop on your own machine

```sh
npm install -g rewrite-anything     # or keep using npx
rwa doctor                          # Xcode, simulator, Maestro, ffmpeg (Android: --platform android)
rwa inventory ../my-expo-app --init # routes, deep links, native modules, port order, starter config
```

Give your agent the pack for your migration (the packs are experimental, so they are not in the npm package: take them from the [repository](https://github.com/farisbasha/rewrite-anything/tree/main/packs)):

```sh
git clone --depth 1 https://github.com/farisbasha/rewrite-anything /tmp/rewrite-anything
mkdir -p .claude/skills && cp -R /tmp/rewrite-anything/packs/expo-to-swiftui .claude/skills/
```

Then ask your agent: *"Port the settings screen of ../my-expo-app to SwiftUI with rewrite-anything."* A screen is done when the script says so:

```sh
rwa capture --build        # capture the original app's screens
rwa parity settings        # build the port, open the same route, diff, print PASS / CLOSE / FAIL
rwa report                 # HTML board and a red-to-green GIF
```

## Where next

- What a result means: [concepts](/rewrite-anything/concepts/).
- Your platform: [iOS](/rewrite-anything/app-mode/ios/), [Android](/rewrite-anything/app-mode/android/), [web to Expo](/rewrite-anything/app-mode/web/) or [API mode](/rewrite-anything/api-mode/).
- Your own migration: [write a pack](/rewrite-anything/packs/writing-a-pack/).
- Using an agent: [agents](/rewrite-anything/agents/).
