import { useSyncExternalStore } from 'react';

import { http, jwt, type User } from './api';

// The `User` service of the original holds `current`, which every template reads (the header, show-authed, the comment form).
// AngularJS re-reads it on every digest; here components subscribe to it (http.04).
let current: User | null = null;
const listeners = new Set<() => void>();
const emit = () => {
  for (const l of listeners) l();
};

export const userStore = {
  get current() {
    return current;
  },
  set(u: User | null) {
    current = u;
    emit();
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export const useCurrentUser = () =>
  useSyncExternalStore(userStore.subscribe, () => current);

/** `User.verifyAuth()`: no token = signed out; a token is checked once with GET /user, a failure drops it. */
export async function verifyAuth(): Promise<boolean> {
  if (!jwt.get()) return false;
  if (current) return true;
  try {
    const res = await http<{ user: User }>('GET', '/user');
    userStore.set(res.user);
    return true;
  } catch {
    jwt.destroy();
    return false;
  }
}

/** `User.attemptAuth(type, credentials)`. Rejects with the `$http` error shape. */
export async function attemptAuth(type: 'login' | 'register', credentials: Record<string, unknown>) {
  const res = await http<{ user: User }>('POST', `/users${type === 'login' ? '/login' : ''}`, {
    data: { user: credentials },
  });
  jwt.save(res.user.token);
  userStore.set(res.user);
  return res;
}

export async function updateUser(fields: Record<string, unknown>) {
  const res = await http<{ user: User }>('PUT', '/user', { data: { user: fields } });
  userStore.set(res.user);
  return res.user;
}

export function logout() {
  jwt.destroy();
  userStore.set(null);
}
