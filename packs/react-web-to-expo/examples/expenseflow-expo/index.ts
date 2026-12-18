// snippets/README.md, "Determinism for the port": the shim is installed before the first screen module is imported.
// With Expo Router the entry is expo-router/entry, imported after it (ES imports run in order).
import './src/boot';
import 'expo-router/entry';
