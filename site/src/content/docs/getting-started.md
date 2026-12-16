---
title: Get started in five minutes
description: Run npx rewrite-anything assess on an app, then read a real proof report. No build needed for the first result.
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

## 3. Start a migration with your agent

```sh
npm install -g rewrite-anything     # or keep using npx
rwa doctor                          # what your mode needs (Xcode and Maestro for iOS, adb for Android, ...)
rwa init --agent claude             # or codex | cursor | copilot | all: the kernel rules, the rwa-loop skill, MCP config
rwa start                           # open the migration in .rewrite-anything/
```

Then ask your agent: *"Port this app to SwiftUI with rewrite-anything. Follow `rwa next`."* From there the agent runs
`rwa next`, does the one step it names (discover, plan, scaffold, then port and prove one unit at a time), and runs
it again. A unit is done only when `rwa prove <unit>` prints PASS; decisions such as approving the plan or a waiver
come back to you. How the loop works: [the harness](/rewrite-anything/harness/how-it-works/); every command:
[the loop](/rewrite-anything/harness/loop/).

Packs the proof ledger marks verified are in the npm package; experimental ones are read from the
[repository](https://github.com/farisbasha/rewrite-anything/tree/main/packs). With no pack for your pair, `rwa next`
gives the stack playbooks as the rules.

## Where next

- What a result means: [concepts](/rewrite-anything/concepts/).
- Your platform: [iOS](/rewrite-anything/app-mode/ios/), [Android](/rewrite-anything/app-mode/android/), [web to Expo](/rewrite-anything/app-mode/web/) or [API mode](/rewrite-anything/api-mode/).
- Your own migration: [write a pack](/rewrite-anything/packs/writing-a-pack/).
- Using an agent: [agents](/rewrite-anything/agents/); the harness: [how it works](/rewrite-anything/harness/how-it-works/).
