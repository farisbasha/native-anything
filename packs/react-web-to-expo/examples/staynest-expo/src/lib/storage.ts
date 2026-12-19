// Namespaced storage helpers (storage.js of the original). localStorage is synchronous; AsyncStorage is not, so every key of the app
// is read into memory once before the first screen (determinism.06: nothing that depends on storage is shown before it has loaded),
// and `load` reads that copy synchronously. `save` writes the copy and AsyncStorage.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { APP } from './config';
import { appRandom } from './random';
import { inrDigits } from './format';

const ns = (k: string) => `${APP.key}:${k}`;
const cache = new Map<string, string>();

export async function initStorage(): Promise<void> {
  // determinism.03: a gate build can start from empty storage, as a fresh browser profile does
  if (process.env.EXPO_PUBLIC_RWA_FRESH === '1') {
    const all = await AsyncStorage.getAllKeys();
    await AsyncStorage.multiRemove(all.filter((k) => k.startsWith(APP.key + ':')));
  }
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

/** Removes every key of the app (Settings, "Clear data"). */
export async function clearAll(): Promise<void> {
  const keys = [...cache.keys()];
  cache.clear();
  const all = await AsyncStorage.getAllKeys();
  await AsyncStorage.multiRemove([...new Set([...keys, ...all.filter((k) => k.startsWith(APP.key + ':'))])]);
}

export const uid = (p = '') => p + appRandom().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);

export const inr = (n: number) => '₹' + inrDigits(Math.round(n));
