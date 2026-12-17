// Port of src/app/branding.tsx. The original writes the accent tokens as CSS variables on <html>; the port hands the resolved
// colours to the screens through useColors() (theme.ts). Favicon and document.title have no counterpart in an app.
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { config, useWorkspace } from './context';
import { preferenceStorage } from './storage';
import { accentStorageKey, isAccent, readAccent, saveAccent } from '../core/branding/palette';
import type { AccentId } from '../core/branding/palette';
import { colorsFor } from '../theme';
import type { Colors } from '../theme';

interface BrandingContext {
  accent: AccentId;
  setAccent: (accent: AccentId) => void;
  resetAccent: () => void;
  storageError: boolean;
  colors: Colors;
}
const Context = createContext<BrandingContext | null>(null);
const preferenceKey = accentStorageKey(config.name, config.dataMode, config.apiBasePath);
const storage = preferenceStorage;
/** config.logoPath is null in the default deployment: the brand mark draws the Feather layers icon. */
export const brandLogo = null;

export function BrandingProvider({ children }: { children: ReactNode }) {
  const { resolvedTheme } = useWorkspace();
  const [accent, setValue] = useState(() =>
    readAccent(storage, preferenceKey, config.defaultAccent, config.allowAccentCustomization),
  );
  const [storageError, setStorageError] = useState(false);
  const setAccent = useCallback((value: AccentId) => {
    if (!config.allowAccentCustomization || !isAccent(value)) return;
    setValue(value);
    setStorageError(!saveAccent(storage, preferenceKey, value));
  }, []);
  const resetAccent = useCallback(() => {
    if (!config.allowAccentCustomization) return;
    setValue(config.defaultAccent);
    setStorageError(!saveAccent(storage, preferenceKey, null));
  }, []);
  const colors = useMemo(() => colorsFor(resolvedTheme, accent), [resolvedTheme, accent]);
  const value = useMemo(
    () => ({ accent, setAccent, resetAccent, storageError, colors }),
    [accent, setAccent, resetAccent, storageError, colors],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useBranding() {
  const value = useContext(Context);
  if (!value) throw new Error('BrandingProvider missing');
  return value;
}
export function useColors(): Colors {
  return useBranding().colors;
}
