import { useRouter } from 'expo-router';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import * as api from './api';
import type { CurrentUser } from './types';

// AuthProvider + UserProvider of the original: there the server component called getCurrentUser() per request
// and passed the user down. Here the provider restores the stored session once and asks GET /api/data/me.
interface AuthCtx {
  /** undefined while the stored session is being checked. */
  currentUser: CurrentUser | null | undefined;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}
const AuthContext = createContext<AuthCtx>({
  currentUser: undefined,
  signIn: async () => {},
  signOut: async () => {},
  refresh: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<CurrentUser | null | undefined>(undefined);
  const refresh = useCallback(async () => {
    await api.restoreSession();
    try {
      setCurrentUser(api.hasSession() ? await api.getMe() : null);
    } catch {
      setCurrentUser(null);
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  const value = useMemo<AuthCtx>(
    () => ({
      currentUser,
      refresh,
      signIn: async (email, password) => {
        await api.login(email, password);
        await refresh();
      },
      signOut: async () => {
        await api.logout();
        setCurrentUser(null);
      },
    }),
    [currentUser, refresh],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

/** withAuth middleware of the original: /editor and /settings redirect to /login?callback=<path> without a session. */
export function useRequireAuth(path: string): CurrentUser | null | undefined {
  const { currentUser } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (currentUser === null) router.replace({ pathname: '/login', params: { callback: path } });
  }, [currentUser, path, router]);
  return currentUser;
}
