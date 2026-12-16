// Port of UserService + JwtService + the app initializer (core/auth). RxJS BehaviorSubjects -> React state in a context.
// States: loading (token stored, /user not answered yet), authenticated, unauthenticated, unavailable (5xx: keep the token,
// retry with a 2 s, 4 s, 8 s, 16 s, 16 s ... backoff).
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { type ApiError, api, jwt, type User } from './api';

export type AuthState = 'authenticated' | 'unauthenticated' | 'unavailable' | 'loading';

interface Auth {
  state: AuthState;
  user: User | null;
  login: (c: { email: string; password: string }) => Promise<void>;
  register: (c: { username: string; email: string; password: string }) => Promise<void>;
  update: (u: Partial<User>) => Promise<User>;
  logout: () => void;
  purge: () => void;
}

const Ctx = createContext<Auth>(null as unknown as Auth);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(jwt.get() ? 'loading' : 'unauthenticated');
  const [user, setUser] = useState<User | null>(null);
  const retry = useRef<{ attempt: number; timer?: ReturnType<typeof setTimeout> }>({ attempt: 0 });

  const cancelRetry = () => {
    clearTimeout(retry.current.timer);
    retry.current.timer = undefined;
  };
  const setAuth = useCallback((u: User) => {
    cancelRetry();
    retry.current.attempt = 0;
    jwt.save(u.token);
    setUser(u);
    setState('authenticated');
  }, []);
  const purge = useCallback(() => {
    cancelRetry();
    retry.current.attempt = 0;
    jwt.destroy();
    setUser(null);
    setState('unauthenticated');
  }, []);

  // getCurrentUser(): 4xx -> purge, 5xx or network -> unavailable and retry
  const loadUser = useCallback(() => {
    api
      .currentUser()
      .then(({ user }) => setAuth(user))
      .catch((err: ApiError) => {
        if (err.status >= 400 && err.status < 500) return purge();
        setUser(null);
        setState('unavailable');
        cancelRetry();
        if (!jwt.get()) return;
        const delay = Math.min(2 * 2 ** retry.current.attempt, 16);
        retry.current.attempt++;
        retry.current.timer = setTimeout(() => {
          if (jwt.get()) {
            setState('loading');
            loadUser();
          }
        }, delay * 1000);
      });
  }, [setAuth, purge]);

  useEffect(() => {
    if (jwt.get()) loadUser();
    return cancelRetry;
  }, [loadUser]);

  const value = useMemo<Auth>(
    () => ({
      state,
      user,
      login: async (c) => setAuth((await api.login(c)).user),
      register: async (c) => setAuth((await api.register(c)).user),
      update: async (u) => {
        const { user } = await api.updateUser(u);
        setUser(user);
        return user;
      },
      logout: () => purge(),
      purge,
    }),
    [state, user, setAuth, purge],
  );

  // The Angular app initializer holds the first render back until the stored token has been checked.
  return <Ctx.Provider value={value}>{state === 'loading' && !user ? null : children}</Ctx.Provider>;
}
