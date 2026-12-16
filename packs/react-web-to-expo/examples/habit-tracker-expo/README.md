# Example: habit-tracker-expo (third sample, NO-GO)

A port of [thetanishquejain/habit-tracker](https://github.com/thetanishquejain/habit-tracker) (MIT, pinned at `a14bde8b440164a625af5e3c056e6f6e298fce9b`) to Expo SDK 58 + Expo Router.
The original is not copied here. The app's logic (types, utils, services, contexts) is copied from it (see [LICENSE-original](LICENSE-original)); the UI is new.
Result and limits: [proof](../../proof/habit-tracker/README.md). Mapping and stand-ins: [MAPPING.md](MAPPING.md).

## Reproduce

1. Build the original (`npm ci && npm run build`) and capture it twice: `npx rewrite-anything web capture <original>/dist --flow flows/flow.json --out web-a` (again into `web-b`).
2. Dump its demo data once (`node gate/dump-seed.mjs <original>/dist src/seed.json`, `CHROME_BIN` set); the committed `src/seed.json` is the result.
3. `npm install`, start Metro with `gate/metro.sh`, Expo Go (SDK 58) on the phone, then
   `ANDROID_SERIAL=<serial> node gate/capture-android.mjs flows/flow-android.json and-a` (again into `and-b`).
4. `npx rewrite-anything web compare web-a and-a --noise web-a,web-b --noise and-a,and-b`.
5. Seeded defects: `ANDROID_SERIAL=<serial> gate/run-mutations.sh web-a out-mut`.
