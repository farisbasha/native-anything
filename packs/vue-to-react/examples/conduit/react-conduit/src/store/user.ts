// Pinia defineStore('user') -> a Zustand store. Same localStorage key and shape as the Vue app.
import { create } from 'zustand';
import { setToken, type User } from '../services/api';

const KEY = 'user';
const read = (): User | null => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '') as User;
  } catch {
    return null;
  }
};

export const isAuthorized = (): boolean => !!read();

interface UserState {
  user: User | null;
  isAuthorized: boolean;
  updateUser: (u?: User | null) => void;
}

export const useUserStore = create<UserState>((set) => ({
  user: read(),
  isAuthorized: !!read(),
  updateUser: (u) => {
    if (u) {
      localStorage.setItem(KEY, JSON.stringify(u));
      setToken(u.token);
    } else {
      localStorage.removeItem(KEY);
      setToken(null);
    }
    set({ user: u ?? null, isAuthorized: !!u });
  },
}));

// plugins/set-authorization-token.ts
setToken(read()?.token ?? null);
