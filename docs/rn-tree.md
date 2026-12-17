# In-app tree source for React Native / Expo ports (`rwa-rn-tree`)

Experimental, dev and gate builds only. Format `rwa.rn-tree.v0` (internal, versioned).

## Why

`uiautomator` sees what Android's accessibility layer shows. For a React Native app that loses three things the
web side knows: nested `<Text>` spans (a `<strong>` inside a paragraph is one node), the difference between a link and a
button (both are "clickable view"), and font sizes and declared colours. The in-app source reads the React host tree of
your own port instead and reports, for every Text, control, image and text input: the layout frame in dp, the text with its
nested spans and their styles, `accessibilityRole` (link and button stay different), the accessible name, `testID`, colours.

`rwa` turns the dump into the same neutral element tree as every other source, with
`capabilities: { spans: true, roleGroups: [], headings: true, textStyle: true, boxes: false, textBox: 'lines' }` (each text carries `textRect`, its laid-out line boxes, see below; a view that only carries an `accessibilityLabel` is listed as a `label` node). The comparator then
compares span styles (`span` finding), no longer folds a link into a button, and does not need the pixel-ink workaround for
font sizes. When the app does not answer, the state fails: a `uiautomator` tree can say less,
so it is not a quiet replacement (it is still saved beside the capture, and is the source when `RWA_TREE` is off).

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

The same channel takes commands the app does itself, because `adb` cannot do them exactly: `collector.command({ scroll: 320 })` scrolls the main
scrolling view to that offset (new architecture only) and `collector.command({ blur: true })` takes the focus off a field. Both reject when the app cannot do it.

## Line boxes (`textRect`)

A Text host frame is its layout box: padding included, stretched to its container. What the user sees is the text lines, so the
module wraps `react-native`'s `Text` (`installTextLayoutPatch`, called by `RwaTreeRoot` before the app renders) to receive
`onTextLayout` for every Text, keeps the last lines on the callback and reads them in the dump: `textRect` = frame + border + padding +
the union of the lines. The app's own `onTextLayout` still runs. If this React Native does not let the export be replaced, the dump
has no `textRect`s, the adapter does not declare `textBox: 'lines'`, and the comparison falls back to ink on the screenshot. Texts rendered
through a component that imports `Text` from a deep path (`react-native/Libraries/Text/Text`) are not measured either; the adapter then
declares nothing, never a half-measured tree.

## Declared look (`look`)

Each node also carries what its styles ask for: the runs of a text with their style, the painted box around it (background, border, radius),
placeholder, alignment, icon colour and states. Colours are composited over what is behind them, opacity included. They come from the
props of the host nodes, so they say what the port asked for, not what the phone painted. With them the adapter declares
`capabilities.look`, and the comparator checks them against the web original ([web-to-expo](web-to-expo.md#declared-look-web-original-against-a-native-port)).

## Never shipped

The module is only `require`d under `__DEV__ && EXPO_PUBLIC_RWA_TREE === '1'`. Metro folds `__DEV__` to `false` in a production
bundle, so the file is not in it. Prove it on your own export: `node scripts/rn-tree-prod-check.mjs <app-dir>` runs
`expo export` with the flag on and fails when a marker string of the module is in the output. `--control` also exports a dev bundle and requires the markers there, so the check cannot pass because the markers vanished. Run on the todomvc port (Hermes, SDK 58): production bundle clean, dev bundle holds the module ([evidence](../packs/react-web-to-expo/proof/todomvc/rerun/prod-check.txt)).

## What it does not see

Shadows, gradients, background images and anything drawn natively without a Text/Image/TextInput host node (charts, canvases).
Those stay unmeasured, as with `uiautomator`. Frames come from `getBoundingClientRect` (React Native 0.83+) or `measureInWindow`.

## How to add another source (contributors)

A tree source is a function from a raw dump to `ElementTree` (`src/modes/app/structural/types.ts`) that declares what it can
express in `capabilities`. Add the adapter under `src/modes/app/structural/adapters/`, a test with a recorded dump under `test/`,
and nothing in the comparator: it reads `capabilities`. Run `node --test dist/test/rn-tree.test.js` after `npm run build`.
