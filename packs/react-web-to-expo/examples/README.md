# Example: shiyi-expo

A port of the web app `shiyi-math-practice` (React 18 and Vite, a first-grade maths practice app in Chinese
with pinyin ruby text) to Expo SDK 58. It has four in-app pages, measured as five states: home, daily practice,
special practice (category list), special practice (a question), and mistake review (empty).
Licences: [LICENSE.md](LICENSE.md).

The web original is not copied here. Get it from https://github.com/jackli01030/shiyi-math-practice and build it
(`npm install && npm run build`).

## Reproduce

1. Capture the original at phone size, twice:
   `npx rewrite-anything web capture <original>/dist --flow shiyi-expo/flows/flow.json --out web-a`
   (run it again into `web-b`).
2. Install the example (`cd shiyi-expo && npm install`), start Metro with `gate/metro.sh`, and install Expo Go
   (SDK 58) on the phone. Capture with
   `ANDROID_SERIAL=<serial> node gate/capture-android.mjs flows/flow.json and-a`, then again into `and-b`.
3. Compare: `npx rewrite-anything web compare web-a and-a --noise web-a,web-b --noise and-a,and-b`.
4. Seeded defects: `ANDROID_SERIAL=<serial> gate/run-mutations.sh web-a out-mut`.

The scripts are example tooling, not part of the engine. The Android capture uses the neutral element tree
(`src/modes/app/structural/adapters/uiautomator.ts`).
