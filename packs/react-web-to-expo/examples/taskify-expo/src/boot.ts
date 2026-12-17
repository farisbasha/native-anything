// Imported first by index.ts, before Expo Router loads any screen: frozen clock and seeded random for test builds
// (determinism.01, determinism.02), and an empty AsyncStorage when the gate asks for a fresh start (determinism.03).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { installDeterminism } from './determinism';

installDeterminism();
if (process.env.EXPO_PUBLIC_RWA_FRESH === '1') {
  AsyncStorage.clear().catch(() => undefined);
}
