// Port of src/utils/storage.js: localStorage becomes AsyncStorage (the same key). Reads are async on the phone, so the
// store shows nothing until the database is loaded (determinism.06).
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'grocerymart.db.v1';

export async function loadDb(): Promise<unknown> {
  // determinism.03: a gate build starts from empty storage, as the web driver's fresh Chrome profile does.
  if (process.env.EXPO_PUBLIC_RWA_FRESH === '1') {
    await clearDb();
    return null;
  }
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    console.error('Failed to read saved data, starting fresh.', err);
    return null;
  }
}

export function saveDb(db: unknown): void {
  AsyncStorage.setItem(KEY, JSON.stringify(db)).catch((err) => console.error('Failed to persist data.', err));
}

export async function clearDb(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function exportBackup(db: unknown): string {
  return JSON.stringify(db, null, 2);
}
