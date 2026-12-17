// Port of src/app/context.tsx. Same state and the same provider bundle (core/providers, unchanged); the browser parts change:
// - import.meta.env (Vite) is not available: the port runs the default deployment (no VITE_* variables), as the build that was captured.
// - matchMedia('(prefers-color-scheme: dark)') becomes useColorScheme().
// - document.documentElement lang/dir/data-theme are not needed: the theme is read through useColors() (branding.tsx).
//   The direction for Arabic is not ported (PORT-LOG.md, gaps).
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { resolveDeploymentConfig } from '../core/config';
import { createProviders } from '../core/providers';
import { loadStorage, localStore, preferenceStorage, sessionStore } from './storage';
import { readPreference, writePreference } from '../core/preferences';
import { translate } from '../core/i18n';
import type { MessageKey } from '../core/i18n';
import type { DataProvider, Identity, Locale, Role, Theme } from '../core/model';
import type { Credentials, ProviderBundle } from '../core/providers/contract';

export const config = resolveDeploymentConfig({}, 'production');
const preference = 'general-admin.preferences.';
function readLocale(): Locale {
  const saved = readPreference(preferenceStorage, preference + 'locale');
  return saved === 'ar' || saved === 'en' ? saved : config.locale;
}
function readTheme(): Theme {
  const saved = readPreference(preferenceStorage, preference + 'theme');
  return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : config.theme;
}
interface WorkspaceContext {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  resolvedTheme: 'light' | 'dark';
  t: (key: MessageKey) => string;
  identity: Identity | null;
  ready: boolean;
  sessionError: unknown;
  sessionExpired: boolean;
  retrySession: () => void;
  providerMode: ProviderBundle['mode'];
  signIn: (role: Role) => Promise<void>;
  signInWithCredentials: (credentials: Credentials) => Promise<void>;
  signOut: () => Promise<void>;
  data: DataProvider;
  resetSampleData?: () => Promise<void>;
}
const Context = createContext<WorkspaceContext | null>(null);

/** App.tsx ConfiguredApp: the providers are created once; storage is loaded first (determinism.06). */
export function useProviders(): ProviderBundle | null | 'failed' {
  const [result, setResult] = useState<ProviderBundle | null | 'failed'>(null);
  useEffect(() => {
    let active = true;
    void loadStorage().then(() => {
      if (!active) return;
      try {
        setResult(
          createProviders(config, {
            sessionStorage: () => sessionStore,
            localStorage: () => localStore,
            origin: 'https://localhost',
            pathname: '/',
          }),
        );
      } catch {
        setResult('failed');
      }
    });
    return () => {
      active = false;
    };
  }, []);
  return result;
}

export function WorkspaceProvider({ children, providers }: { children: ReactNode; providers: ProviderBundle }) {
  const [locale, setLocale] = useState(readLocale);
  const [theme, setTheme] = useState(readTheme);
  const systemDark = useColorScheme() === 'dark';
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [ready, setReady] = useState(false);
  const [sessionError, setSessionError] = useState<unknown>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [revision, setRevision] = useState(0);
  const retrySession = useCallback(() => {
    setReady(false);
    setSessionError(null);
    setIdentity(null);
    setRevision((value) => value + 1);
  }, []);
  useEffect(() => {
    let active = true;
    void providers.auth.getSession().then(
      (value) => {
        if (active) {
          setIdentity(value);
          setReady(true);
        }
      },
      (error) => {
        if (active) {
          setIdentity(null);
          setSessionError(error instanceof Error ? error : new Error('networkError'));
        }
      },
    );
    return () => {
      active = false;
    };
  }, [providers, revision]);
  useEffect(() => {
    if (providers.mode !== 'rest') return;
    return providers.auth.onExpired(() => {
      setIdentity(null);
      setSessionExpired(true);
    });
  }, [providers]);
  const resolvedTheme = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;
  useEffect(() => {
    writePreference(preferenceStorage, preference + 'locale', locale);
  }, [locale]);
  useEffect(() => {
    writePreference(preferenceStorage, preference + 'theme', theme);
  }, [theme]);
  const value = useMemo<WorkspaceContext>(
    () => ({
      locale,
      setLocale,
      theme,
      setTheme,
      resolvedTheme,
      t: (key) => translate(locale, key),
      identity,
      ready,
      sessionError,
      sessionExpired,
      retrySession,
      providerMode: providers.mode,
      data: providers.data,
      resetSampleData: providers.mode === 'demo' ? providers.resetSampleData : undefined,
      signIn: async (role) => {
        if (providers.mode !== 'demo') throw new Error('forbidden');
        setIdentity(await providers.auth.signInAs(role));
        setSessionExpired(false);
      },
      signInWithCredentials: async (credentials) => {
        if (providers.mode !== 'rest') throw new Error('forbidden');
        setIdentity(await providers.auth.signIn(credentials));
        setSessionExpired(false);
      },
      signOut: async () => {
        await providers.auth.signOut();
        setIdentity(null);
        setSessionExpired(false);
      },
    }),
    [locale, theme, resolvedTheme, identity, ready, sessionError, sessionExpired, retrySession, providers],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useWorkspace() {
  const value = useContext(Context);
  if (!value) throw new Error('WorkspaceProvider missing');
  return value;
}
