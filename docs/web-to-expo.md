# Web to Expo (structural check)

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

Two samples, one phone (Samsung SM-A226B), Chrome against Expo Go. Details and numbers:
[packs/react-web-to-expo/proof](../packs/react-web-to-expo/proof/README.md).

- **Sample 1**, [shiyi-math-practice](https://github.com/jackli01030/shiyi-math-practice) (MIT, one page, no router), Expo SDK 58.
  Five states, all pass; the same app captured twice has no difference on either side; ten seeded defects, all caught. The
  comparator was tuned on this sample (nine logged corrections).
- **Sample 2**, [reacttsnotpad](https://github.com/sherksiva/reacttsnotpad) (MIT, Vite, react-router, react-bootstrap, five routes,
  a dialog), ported with Expo Router, run with the comparator unchanged. Seven states: **none pass**, and the only finding left in
  every state is `role` (an anchor wrapping a button is a link plus a button on the web and two buttons in `uiautomator`).
  Coverage is 100 %, positions within 1.8 dp (one dialog at 7.9 dp of 8), text size within 3 %, colours within dE 2.
  Noise: web twice and Android twice, no difference. Seeded defects: 9 of 9 captured defects caught (the wrong-background defect is built but was not captured), each naming the element.

So: text, order, geometry, size, colour and the noise floor generalised to a second app without changes; the role check did not,
because the Android tree has no link role. Proposals are in the proof; nothing was changed.

## The pack

[`packs/react-web-to-expo`](../packs/react-web-to-expo) holds the method for an agent, mappings from CSS and
DOM to React Native with their evidence, and the example port with the gate scripts. It is experimental and
not shipped in the npm package.
