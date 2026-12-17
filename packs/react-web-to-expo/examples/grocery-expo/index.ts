// The pack's determinism snippet runs before the app's first module (snippets/README.md: "Install it in index.ts before
// registerRootComponent"); with Expo Router the entry is expo-router/entry, imported after it.
import './src/boot';
import 'expo-router/entry';
