# In-app tree source for React Native / Expo ports (`rwa-rn-tree`)

Experimental, dev and gate builds only. Format `rwa.rn-tree.v0` (internal, versioned).

## Why

`uiautomator` sees what Android's accessibility layer shows. For a React Native app that loses three things the
web side knows: nested `<Text>` spans (a `<strong>` inside a paragraph is one node), the difference between a link and a
button (both are "clickable view"), and font sizes and declared colours. The in-app source reads the React host tree of
your own port instead and reports, for every Text, control, image and text input: the layout frame in dp, the text with its
nested spans and their styles, `accessibilityRole` (link and button stay different), the accessible name, `testID`, colours.

`rwa` turns the dump into the same neutral element tree as every other source, with
`capabilities: { spans: true, roleGroups: [], headings: true, textStyle: true, boxes: false, textBox: 'layout' }` (text frames are layout boxes; a view that only carries an `accessibilityLabel` is listed as a `label` node). The comparator then
compares span styles (`span` finding), no longer folds a link into a button, and does not need the pixel-ink workaround for
font sizes. `uiautomator` stays as the fallback: when the app does not answer, the capture keeps the `uiautomator` tree and
says so (`source: android-uiautomator`).

## Use it in a port

1. Copy `packs/react-web-to-expo/snippets/rwa-rn-tree.ts` to `src/rwa-rn-tree.ts` (one file, no imports).
2. In the root layout:

   ```tsx
   const RwaTree = __DEV__ && process.env.EXPO_PUBLIC_RWA_TREE === '1' ? require('../src/rwa-rn-tree') : null;
   // ...
   return RwaTree ? <RwaTree.RwaTreeRoot endpoint={process.env.EXPO_PUBLIC_RWA_TREE_ENDPOINT}>{root}</RwaTree.RwaTreeRoot> : root;
   ```

3. Start Metro with `EXPO_PUBLIC_RWA_TREE=1` (and `EXPO_PUBLIC_RWA_TREE_ENDPOINT=http://127.0.0.1:8099`).
4. In the capture script start the collector (`src/modes/app/drivers/android/rn-tree-collector.ts`), `adb reverse tcp:8099 tcp:8099`,
   call `collector.request()` per state, convert with `rnTreeToTree(dump, { scale, screen, statusBarDp, navBarDp, origin })`.
   `calibrateOrigin(dump, uiautomatorTree)` finds where the dump's (0, 0) sits on the screen from texts both sources show.
   A worked script: `packs/react-web-to-expo/examples/habit-tracker-expo/gate/capture-android.mjs` (`RWA_TREE=1`).

## Never shipped

The module is only `require`d under `__DEV__ && EXPO_PUBLIC_RWA_TREE === '1'`. Metro folds `__DEV__` to `false` in a production
bundle, so the file is not in it. Prove it on your own export: `node scripts/rn-tree-prod-check.mjs <app-dir>` runs
`expo export` with the flag on and fails when a marker string of the module is in the output. `--control` also exports a dev bundle and requires the markers there, so the check cannot pass because the markers vanished. Run on the todomvc port (Hermes, SDK 58): production bundle clean, dev bundle holds the module ([evidence](../packs/react-web-to-expo/proof/todomvc/rerun/prod-check.txt)).

## What it does not see

Painted boxes (backgrounds, borders) and anything drawn natively without a Text/Image/TextInput host node (charts, canvases).
Those stay unmeasured, as with `uiautomator`. Frames come from `getBoundingClientRect` (React Native 0.83+) or `measureInWindow`.

## How to add another source (contributors)

A tree source is a function from a raw dump to `ElementTree` (`src/modes/app/structural/types.ts`) that declares what it can
express in `capabilities`. Add the adapter under `src/modes/app/structural/adapters/`, a test with a recorded dump under `test/`,
and nothing in the comparator: it reads `capabilities`. Run `node --test dist/test/rn-tree.test.js` after `npm run build`.
