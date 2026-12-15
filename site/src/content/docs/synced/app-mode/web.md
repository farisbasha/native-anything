---
title: "Web to Expo (structural check)"
slug: app-mode/web
editUrl: https://github.com/farisbasha/rewrite-anything/edit/main/docs/web-to-expo.md
sidebar:
  order: 4
---

Experimental. This page says what has been measured and what has not.

## What it does

Web and native never match pixel for pixel: the text engines, fonts and system bars differ. So this mode
compares the two apps as element trees:

1. `rwa web capture <url|built-dir> --flow flow.json` opens the web app in headless Chrome with a phone-sized
   viewport (a device profile in dp), runs each state of the flow from a fresh page load, and writes
   `<state>.png` and `<state>.tree.json` (role, accessible name, text, frame, colours).
   The clock is frozen, `Math.random` is seeded, the time zone is fixed and animations are off.
2. The port is captured the same way on a phone: the neutral tree comes from `uiautomator`
   (`src/modes/app/structural/adapters/uiautomator.ts`), the screenshot from `adb`.
3. `rwa web compare <original-dir> <port-dir>` matches texts and controls by content and reading order and reports
   findings, each with the measured value, the tolerance and a fix hint: `missing`, `extra`, `text`, `role`, `order`,
   `relation`, `position`, `size`, `color`, `background`. Exit code 1 when any state fails.

Tolerances start from a platform floor (position 8 dp by edge, text size 15 %, control size 10 %, +4 dp,
colour distance 14). A noise run (`--noise <a>,<b>`, the same app captured twice) can only widen them.
Colours and text frames are read from the screenshots, the same way on both sides.

## What is proven

One sample: [shiyi-math-practice](https://github.com/jackli01030/shiyi-math-practice) (MIT), ported to Expo SDK 58.
Five states, headless Chrome against Expo Go on one Samsung SM-A226B: all five pass; the same app captured twice has
no difference on either side; ten seeded defects (missing, changed and extra text, missing control, swapped order,
shifted block, larger type, shorter control, wrong text colour, wrong background) are all caught.
Details, numbers and limits: [packs/react-web-to-expo/proof](https://github.com/farisbasha/rewrite-anything/blob/main/packs/react-web-to-expo/proof/README.md).

## What is not proven

- iOS, Mobile Safari, WebKit text layout. Nothing is measured there.
- Scrolling, dark mode, animations, behaviour, other Android fonts and devices, other web frameworks than React.
- A standalone build: the port ran in Expo Go with a development bundle.
- More than one sample app. The comparator was tuned on this one; a second sample is the next test.
- Painted boxes, font sizes and headings on Android: `uiautomator` does not show them.

## The pack

[`packs/react-web-to-expo`](https://github.com/farisbasha/rewrite-anything/tree/main/packs/react-web-to-expo) holds the method for an agent, mappings from CSS and
DOM to React Native with their evidence, and the example port with the gate scripts. It is experimental and
not shipped in the npm package.
