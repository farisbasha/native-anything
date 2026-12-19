// Entry: the determinism shim (snippets/determinism.ts, determinism.01 and .02) is installed before Expo Router loads any screen.
// Imports run in order, so the side-effect module goes first.
import './src/install-determinism';
import 'expo-router/entry';
