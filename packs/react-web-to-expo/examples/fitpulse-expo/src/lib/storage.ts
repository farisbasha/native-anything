// Port of src/storage.js. localStorage is synchronous; AsyncStorage is not. The app reads every key once at start
// (`preloadStorage`, awaited by the root layout before anything renders: determinism.06), then load/save work on that
// copy synchronously as on the web and write through to AsyncStorage.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { APP } from './config';

const ns = (k: string) => `${APP.key}:${k}`;
const cache = new Map<string, string>();

export async function preloadStorage(): Promise<void> {
  // determinism.03: a fresh start in test builds, as the web driver starts from an empty localStorage.
  if (process.env.EXPO_PUBLIC_RWA_FRESH === '1') await AsyncStorage.clear();
  const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(APP.key + ':'));
  const pairs = await AsyncStorage.multiGet(keys);
  for (const [k, v] of pairs) if (v != null) cache.set(k, v);
}

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = cache.get(ns(key));
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  try {
    const raw = JSON.stringify(value);
    cache.set(ns(key), raw);
    AsyncStorage.setItem(ns(key), raw).catch(() => {});
  } catch {
    /* storage unavailable */
  }
}

export function remove(key: string): void {
  cache.delete(ns(key));
  AsyncStorage.removeItem(ns(key)).catch(() => {});
}

/** Settings "Clear data": every key of this app (the web removes the localStorage keys with the app's prefix). */
export function clearAll(): void {
  const keys = [...cache.keys()];
  cache.clear();
  AsyncStorage.multiRemove(keys).catch(() => {});
}

/** sessionStorage: lives as long as the running app. */
export const sessionStore = new Map<string, string>();

// determinism.08: ids are not drawn; the original's Math.random + Date.now id is kept (Math.random exists in Hermes).
export const uid = (p = '') => p + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
