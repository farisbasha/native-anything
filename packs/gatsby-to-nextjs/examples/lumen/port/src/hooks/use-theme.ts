'use client';
// The theme atom of the original (diesel `atom` + `useCoilPersistedState`): one value shared by every component, kept in
// localStorage under "diesel:theme-atom" as JSON ({"mode":"dark"}), the key the inline script of onRenderBody reads.
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { themeAtomKey } from '@/constants/theme';
import { getDefaultColorMode } from '@/utils/get-default-color-mode';

interface Theme {
  mode: 'dark' | 'light';
}

const listeners = new Set<() => void>();
let current: Theme | undefined;

function read(): Theme {
  if (current) return current;
  try {
    const stored = window.localStorage.getItem(themeAtomKey);
    current = stored ? (JSON.parse(stored) as Theme) : { mode: getDefaultColorMode() };
  } catch {
    current = { mode: getDefaultColorMode() };
  }
  return current;
}
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const serverTheme: Theme = { mode: 'light' };

const useTheme = (): readonly [Theme, () => void] => {
  const theme = useSyncExternalStore(subscribe, read, () => serverTheme);
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key && e.key !== themeAtomKey) return;
      current = undefined;
      for (const fn of listeners) fn();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  const toggle = useCallback(() => {
    const next: Theme = { mode: read().mode === 'dark' ? 'light' : 'dark' };
    window.localStorage.setItem(themeAtomKey, JSON.stringify(next));
    current = next;
    for (const fn of listeners) fn();
  }, []);
  return [theme, toggle] as const;
};

export { useTheme };
