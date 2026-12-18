// Port of src/app/storage.ts and the browser storages it hands to the providers.
// - localStorage (records, preferences) becomes AsyncStorage. The providers read synchronously (StoragePort), so the app
//   keeps a memory copy, loaded once before anything that depends on it is drawn (determinism.06), and writes through.
// - sessionStorage (the demo session) lives as long as the tab on the web; here it lives as long as the app process.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StoragePort } from '../core/model';

const PREFIX = 'general-admin.';
const local = new Map<string, string>();
const session = new Map<string, string>();

export const localStore: StoragePort = {
  getItem: (key) => local.get(key) ?? null,
  setItem: (key, value) => {
    local.set(key, value);
    void AsyncStorage.setItem(key, value);
  },
  removeItem: (key) => {
    local.delete(key);
    void AsyncStorage.removeItem(key);
  },
};

export const sessionStore: StoragePort = {
  getItem: (key) => session.get(key) ?? null,
  setItem: (key, value) => void session.set(key, value),
  removeItem: (key) => void session.delete(key),
};

/** The original's preferenceStorage(): localStorage outside the public demo build. */
export function preferenceStorage(): StoragePort {
  return localStore;
}

let loaded: Promise<void> | null = null;
/** determinism.03: `EXPO_PUBLIC_RWA_FRESH=1` starts from empty storage, as a fresh Chrome profile does. */
export function loadStorage(): Promise<void> {
  loaded ??= (async () => {
    try {
      const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(PREFIX));
      if (process.env.EXPO_PUBLIC_RWA_FRESH === '1') {
        await AsyncStorage.multiRemove(keys);
        return;
      }
      for (const [key, value] of await AsyncStorage.multiGet(keys)) if (value !== null) local.set(key, value);
    } catch {
      // Storage is optional for preferences; the records then start from the sample data, as with an empty localStorage.
    }
  })();
  return loaded;
}
