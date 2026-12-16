import AsyncStorage from '@react-native-async-storage/async-storage';

/** Test builds (EXPO_PUBLIC_RWA_FRESH=1) start every launch with empty storage, like a fresh Chrome profile. */
export async function initStorage(fresh: boolean): Promise<void> {
  if (fresh) await AsyncStorage.clear();
}

export async function load<T>(key: string, initial: T): Promise<T> {
  const raw = await AsyncStorage.getItem(key);
  return raw === null ? initial : (JSON.parse(raw) as T);
}

export function save<T>(key: string, value: T): void {
  void AsyncStorage.setItem(key, JSON.stringify(value));
}
