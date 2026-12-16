---
type: feature
---
New workflow `expo-dev-proof.yml`: the Web to Expo structural check on the hosted Android emulator, with the Expo port as a debug build loading its bundle from Metro and the in-app tree source on, so Web to Expo samples no longer need a physical phone. Samples are `ci.json` files. The capture script is now `packs/react-web-to-expo/snippets/capture-android.mjs` (Expo Go or your own debug build).
