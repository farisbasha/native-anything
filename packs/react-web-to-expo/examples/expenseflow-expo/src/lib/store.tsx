// Port of App.jsx's state: five collections kept in localStorage under the same keys, here AsyncStorage (determinism.03 / .06).
import { createContext, useContext, useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { defaultCategories } from '../data/categories';
import { transactions as initialTransactions } from '../data/transactions';

export type TxType = 'income' | 'expense';
export interface Transaction { id: number | string; title: string; category: string; date: string; amount: number; type: TxType | string }
export interface Budget { id: number; category: string; limit: number }
export interface Goal { id: number; name: string; target: number; saved: number }
export interface Payment { id: number; title: string; category: string; amount: number; frequency: string; nextDate: string }
export interface Category { id: number; name: string; type: string }

interface Store {
  transactions: Transaction[]; setTransactions: Dispatch<SetStateAction<Transaction[]>>;
  budgets: Budget[]; setBudgets: Dispatch<SetStateAction<Budget[]>>;
  goals: Goal[]; setGoals: Dispatch<SetStateAction<Goal[]>>;
  payments: Payment[]; setPayments: Dispatch<SetStateAction<Payment[]>>;
  categories: Category[]; setCategories: Dispatch<SetStateAction<Category[]>>;
}

const KEYS = {
  transactions: 'expenseflow_transactions',
  budgets: 'expenseflow_budgets',
  goals: 'expenseflow_goals',
  payments: 'expenseflow_payments',
  categories: 'expenseflow_categories',
} as const;

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}

type Loaded = { -readonly [K in keyof typeof KEYS]: unknown[] | null };

/** Reads the saved collections once, before anything is drawn (determinism.06). */
export async function loadSaved(): Promise<Loaded> {
  // determinism.03: a gate build may ask for a fresh start (Expo Go keeps storage between states).
  if (process.env.EXPO_PUBLIC_RWA_FRESH === '1') {
    await AsyncStorage.multiRemove(Object.values(KEYS)).catch(() => undefined);
  }
  const out: { -readonly [K in keyof Loaded]: Loaded[K] } = { transactions: null, budgets: null, goals: null, payments: null, categories: null };
  for (const k of Object.keys(KEYS) as (keyof typeof KEYS)[]) {
    try {
      const raw = await AsyncStorage.getItem(KEYS[k]);
      out[k] = raw ? (JSON.parse(raw) as unknown[]) : null;
    } catch (error) {
      console.error(`Could not load ${k}:`, error);
    }
  }
  return out;
}

function usePersisted<T>(key: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(initial);
  useEffect(() => {
    // App.jsx writes on every change, the first render included
    AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => undefined);
  }, [key, value]);
  return [value, setValue];
}

export function StoreProvider({ saved, children }: { saved: Loaded; children: ReactNode }) {
  const [transactions, setTransactions] = usePersisted<Transaction[]>(KEYS.transactions, (saved.transactions as Transaction[]) ?? initialTransactions);
  const [budgets, setBudgets] = usePersisted<Budget[]>(KEYS.budgets, (saved.budgets as Budget[]) ?? []);
  const [goals, setGoals] = usePersisted<Goal[]>(KEYS.goals, (saved.goals as Goal[]) ?? []);
  const [payments, setPayments] = usePersisted<Payment[]>(KEYS.payments, (saved.payments as Payment[]) ?? []);
  const [categories, setCategories] = usePersisted<Category[]>(KEYS.categories, (saved.categories as Category[]) ?? defaultCategories);
  return (
    <Ctx.Provider value={{ transactions, setTransactions, budgets, setBudgets, goals, setGoals, payments, setPayments, categories, setCategories }}>
      {children}
    </Ctx.Provider>
  );
}
