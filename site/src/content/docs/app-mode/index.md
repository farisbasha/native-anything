---
title: App mode
description: Prove a rewritten app matches the original on iOS, Android or the web, one screen at a time.
sidebar:
  label: Overview
  order: 0
---

App mode compares a rewritten app with its original, screen by screen. The original and the port run side by side, the same route is opened in both, and a script compares what they show.

| Platform | Pair proven | Status |
| --- | --- | --- |
| [iOS](/rewrite-anything/app-mode/ios/) | React Native / Expo to SwiftUI, simulator | 5 of 5 screens of one sample app pass |
| [Android](/rewrite-anything/app-mode/android/) | React Native / Expo to Jetpack Compose, real phone over adb | alpha: 0 of 5 pass, one is close |
| [Web to Expo](/rewrite-anything/app-mode/web/) | React web to Expo, structural check in headless Chrome | experimental: 5 of 5 states, 10 of 10 seeded defects caught, one sample |

The numbers come from committed reports: see the [proof boards](/rewrite-anything/boards/). The loop is the same everywhere: `rwa capture` the original, port one screen, `rwa parity <screen>`, read the findings, fix, repeat until PASS, then `rwa report` for the board.

All three are experimental packs. Read each page's limits before relying on a green result.
