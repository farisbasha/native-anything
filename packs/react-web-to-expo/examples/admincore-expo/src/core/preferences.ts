import type { StoragePort } from './model';

/** Only optional UI preferences may fail softly. Auth and record writes must not. */
export function readPreference(storage: () => StoragePort, key: string): string | null {
  try {
    return storage().getItem(key);
  } catch {
    return null;
  }
}
export function writePreference(storage: () => StoragePort, key: string, value: string): boolean {
  try {
    storage().setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
