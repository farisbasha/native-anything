// auth.jsx of the original. Passwords are hashed with SHA-256 over salt + password as there; `crypto.subtle` and
// `crypto.getRandomValues` do not exist in Hermes, so expo-crypto does the digest and draws the salt (determinism.08).
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import * as Crypto from 'expo-crypto';
import { APP } from '../lib/config';
import { load, save, remove } from '../lib/storage';

export interface User {
  name: string;
  email: string;
  salt: string;
  hash: string;
  role: string;
  joined: string;
  avatar: string;
  phone: string;
  city: string;
  bio?: string;
}

const sha256 = (text: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text);
const newSalt = () => [...Crypto.getRandomBytes(16)].map((b) => b.toString(16).padStart(2, '0')).join('');

export function passwordStrength(pw = '') {
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  const labels = ['Very weak', 'Weak', 'Fair', 'Good', 'Strong', 'Excellent'];
  return { score: s, label: labels[s], pct: (s / 5) * 100 };
}

interface Ctx {
  user: User | null;
  register: (f: { name: string; email: string; password: string; role: string }) => Promise<User>;
  login: (email: string, password: string, remember?: boolean) => Promise<User>;
  logout: () => void;
  updateProfile: (patch: Partial<User>) => void;
  changePassword: (oldPw: string, newPw: string) => Promise<void>;
  /** The route a signed-out visit asked for (react-router's `state.from` of the redirect to /login). */
  from: { current: string | null };
}

const AuthCtx = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [users, setUsers] = useState<User[]>(() => load<User[]>('users', []));
  // sessionStorage (a session without "remember me") lives as long as the app process: kept in memory here
  const [session, setSession] = useState<{ email: string; at: number } | null>(() => load('session', null));
  const from = useRef<string | null>(null);
  const user = users.find((u) => u.email === session?.email) || null;

  useEffect(() => save('users', users), [users]);

  // Seed the demo account once
  useEffect(() => {
    (async () => {
      if (users.some((u) => u.email === APP.demo.email)) return;
      const salt = newSalt();
      const hash = await sha256(salt + APP.demo.password);
      setUsers((us) => [
        ...us,
        { name: APP.demo.name, email: APP.demo.email, salt, hash, role: APP.demo.role || 'member', joined: new Date().toISOString(), avatar: '😎', phone: '', city: 'Bengaluru' },
      ]);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function register({ name, email, password, role }: { name: string; email: string; password: string; role: string }) {
    email = email.trim().toLowerCase();
    if (users.some((u) => u.email === email)) throw new Error('An account with this email already exists');
    if (passwordStrength(password).score < 3) throw new Error('Please choose a stronger password');
    const salt = newSalt();
    const hash = await sha256(salt + password);
    const u: User = { name: name.trim(), email, salt, hash, role: role || 'member', joined: new Date().toISOString(), avatar: '🙂', phone: '', city: '' };
    setUsers((us) => [...us, u]);
    startSession(email, true);
    return u;
  }

  async function login(email: string, password: string, remember = true) {
    email = email.trim().toLowerCase();
    const u = users.find((x) => x.email === email);
    if (!u) throw new Error('No account found for this email');
    if ((await sha256(u.salt + password)) !== u.hash) throw new Error('Incorrect password');
    startSession(email, remember);
    return u;
  }

  function startSession(email: string, remember: boolean) {
    const s = { email, at: Date.now() };
    setSession(s);
    if (remember) save('session', s);
    else remove('session');
  }

  function logout() {
    setSession(null);
    remove('session');
  }

  function updateProfile(patch: Partial<User>) {
    setUsers((us) => us.map((u) => (u.email === user?.email ? { ...u, ...patch } : u)));
  }

  async function changePassword(oldPw: string, newPw: string) {
    if (!user) return;
    if ((await sha256(user.salt + oldPw)) !== user.hash) throw new Error('Current password is incorrect');
    if (passwordStrength(newPw).score < 3) throw new Error('New password is too weak');
    const salt = newSalt();
    const hash = await sha256(salt + newPw);
    updateProfile({ salt, hash });
  }

  return <AuthCtx.Provider value={{ user, register, login, logout, updateProfile, changePassword, from }}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx) as Ctx;
