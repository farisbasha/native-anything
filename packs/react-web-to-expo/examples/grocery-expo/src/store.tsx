// Port of src/context/StoreContext.jsx: one context holds the whole database and persists it on every change.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { loadDb, saveDb, clearDb } from './utils/storage';
import { seedDb, emptyDb, defaultSettings } from './data/seed';
import { uid, round2, num } from './utils/format';
import { computeTotals, nextInvoiceNo, paymentStatus } from './utils/invoice';
import type { Bill, BillItem, Customer, Db, Product, Settings } from './types';
import { dark, light, type Theme } from './theme';

function normalize(db: unknown): Db | null {
  if (!db || typeof db !== 'object') return null;
  const d = db as Partial<Db>;
  return {
    customers: Array.isArray(d.customers) ? d.customers : [],
    products: Array.isArray(d.products) ? d.products : [],
    bills: Array.isArray(d.bills) ? d.bills : [],
    settings: { ...defaultSettings, ...(d.settings || {}) },
    meta: { invoiceSeq: 0, ...(d.meta || {}) },
  };
}

function addDelta(deltas: Map<string, number>, productId: string | null | undefined, qty: unknown) {
  if (!productId) return;
  deltas.set(productId, (deltas.get(productId) || 0) + num(qty));
}

function applyStock(products: Product[], items: BillItem[] | undefined, sign: number): Product[] {
  const deltas = new Map<string, number>();
  for (const it of items || []) {
    addDelta(deltas, it.productId, it.qty);
    for (const a of it.accessories || []) addDelta(deltas, a.productId, a.qty);
  }
  if (deltas.size === 0) return products;
  return products.map((p) => {
    const d = deltas.get(p.id);
    if (!d) return p;
    return { ...p, stock: round2(num(p.stock) + sign * d), updatedAt: new Date().toISOString() };
  });
}
const deductStock = (products: Product[], items: BillItem[]) => applyStock(products, items, -1);
const restoreStock = (products: Product[], items: BillItem[]) => applyStock(products, items, +1);

export type CustomerInput = Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>;
export type ProductInput = Omit<Product, 'id' | 'createdAt' | 'updatedAt'>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type BillInput = Record<string, any>;

export interface CustomerStats {
  billCount: number;
  totalSpent: number;
  totalPaid: number;
  balance: number;
  lastVisit: string;
  bills: Bill[];
}

interface Store {
  db: Db;
  settings: Settings;
  customers: Customer[];
  products: Product[];
  bills: Bill[];
  theme: Theme;
  addCustomer: (data: CustomerInput) => Customer;
  updateCustomer: (id: string, data: Partial<Customer>) => void;
  deleteCustomer: (id: string) => void;
  addProduct: (data: ProductInput) => Product;
  updateProduct: (id: string, data: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  adjustStock: (id: string, delta: number) => void;
  saveBill: (input: BillInput, existingId?: string | null) => string;
  deleteBill: (id: string) => void;
  updateSettings: (data: Partial<Settings>) => void;
  setTheme: (theme: 'light' | 'dark') => void;
  resetAll: () => void;
  loadDemo: () => void;
  importBackup: (json: string) => void;
  customerStats: (customerId: string) => CustomerStats;
  lowStockProducts: Product[];
  nextInvoiceNo: () => string;
}

const StoreContext = createContext<Store | null>(null);

export function useStore(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within <StoreProvider>');
  return ctx;
}

export function useTheme(): Theme {
  return useStore().theme;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDbState] = useState<Db | null>(null);

  // localStorage is synchronous on the web; AsyncStorage is not. Nothing is drawn until it has loaded (determinism.06).
  useEffect(() => {
    let live = true;
    loadDb().then((saved) => {
      if (live) setDbState(normalize(saved) || seedDb());
    });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (db) saveDb(db);
  }, [db]);

  const update = useCallback((fn: (d: Db) => Db) => setDbState((prev) => (prev ? fn(prev) : prev)), []);
  const setDb = useCallback((d: Db) => setDbState(d), []);

  const addCustomer = useCallback(
    (data: CustomerInput) => {
      const now = new Date().toISOString();
      const customer: Customer = { id: uid(), createdAt: now, updatedAt: now, ...data };
      update((d) => ({ ...d, customers: [customer, ...d.customers] }));
      return customer;
    },
    [update],
  );

  const updateCustomer = useCallback(
    (id: string, data: Partial<Customer>) => {
      update((d) => ({
        ...d,
        customers: d.customers.map((c) => (c.id === id ? { ...c, ...data, id, updatedAt: new Date().toISOString() } : c)),
      }));
    },
    [update],
  );

  const deleteCustomer = useCallback(
    (id: string) => {
      update((d) => ({
        ...d,
        customers: d.customers.filter((c) => c.id !== id),
        bills: d.bills.map((b) => (b.customerId === id ? { ...b, customerId: null } : b)),
      }));
    },
    [update],
  );

  const addProduct = useCallback(
    (data: ProductInput) => {
      const now = new Date().toISOString();
      const product: Product = { id: uid(), createdAt: now, updatedAt: now, ...data };
      update((d) => ({ ...d, products: [product, ...d.products] }));
      return product;
    },
    [update],
  );

  const updateProduct = useCallback(
    (id: string, data: Partial<Product>) => {
      update((d) => ({
        ...d,
        products: d.products.map((p) => (p.id === id ? { ...p, ...data, id, updatedAt: new Date().toISOString() } : p)),
      }));
    },
    [update],
  );

  const deleteProduct = useCallback(
    (id: string) => update((d) => ({ ...d, products: d.products.filter((p) => p.id !== id) })),
    [update],
  );

  const adjustStock = useCallback(
    (id: string, delta: number) => {
      update((d) => ({
        ...d,
        products: d.products.map((p) =>
          p.id === id ? { ...p, stock: round2(num(p.stock) + num(delta)), updatedAt: new Date().toISOString() } : p,
        ),
      }));
    },
    [update],
  );

  const saveBill = useCallback(
    (input: BillInput, existingId: string | null = null) => {
      if (!db) return '';
      const now = new Date().toISOString();
      let bills = [...db.bills];
      let products = db.products.map((p) => ({ ...p }));
      let seq = db.meta.invoiceSeq || 0;
      let createdAt = now;

      if (existingId) {
        const idx = bills.findIndex((b) => b.id === existingId);
        if (idx >= 0) {
          createdAt = bills[idx].createdAt || now;
          products = restoreStock(products, bills[idx].items);
          bills.splice(idx, 1);
        }
      }

      const items: BillItem[] = ((input.items || []) as BillItem[]).map((it) => ({
        id: it.id || uid(),
        productId: it.productId || null,
        name: (it.name || '').trim(),
        unit: it.unit || '',
        qty: round2(num(it.qty)),
        price: round2(num(it.price)),
        itemDiscount: round2(Math.max(0, num(it.itemDiscount))),
        accessories: (it.accessories || [])
          .map((a) => ({
            id: a.id || uid(),
            productId: a.productId || null,
            name: (a.name || '').trim(),
            unit: a.unit || '',
            qty: round2(num(a.qty)),
            price: round2(num(a.price)),
          }))
          .filter((a) => a.name !== ''),
      }));

      const totals = computeTotals({
        items,
        discountType: input.discountType || 'flat',
        discountValue: num(input.discountValue),
        taxRate: num(input.taxRate),
        shipping: num(input.shipping),
        roundOff: !!input.roundOff,
      });

      const amountPaid = round2(Math.max(0, num(input.amountPaid)));
      const { status, balance } = paymentStatus(totals.total, amountPaid);

      const id = existingId || uid();
      const invoiceNo = (input.invoiceNo && String(input.invoiceNo).trim()) || nextInvoiceNo(db.settings.invoicePrefix, seq + 1);

      const bill = {
        ...input,
        id,
        invoiceNo,
        date: input.date || now.slice(0, 10),
        createdAt,
        updatedAt: now,
        items,
        ...totals,
        roundOff: !!input.roundOff,
        dueDate: input.dueDate || '',
        terms: (input.terms || '').trim(),
        customerGstin: (input.customerGstin || '').trim(),
        amountPaid,
        balance,
        status,
      } as unknown as Bill;

      products = deductStock(products, items);
      bills = [bill, ...bills];
      if (!existingId) seq += 1;

      setDb({ ...db, bills, products, meta: { ...db.meta, invoiceSeq: seq } });
      return id;
    },
    [db, setDb],
  );

  const deleteBill = useCallback(
    (id: string) => {
      update((d) => {
        const bill = d.bills.find((b) => b.id === id);
        if (!bill) return d;
        const products = restoreStock(d.products.map((p) => ({ ...p })), bill.items);
        return { ...d, bills: d.bills.filter((b) => b.id !== id), products };
      });
    },
    [update],
  );

  const updateSettings = useCallback(
    (data: Partial<Settings>) => update((d) => ({ ...d, settings: { ...d.settings, ...data } })),
    [update],
  );

  const setTheme = useCallback(
    (theme: 'light' | 'dark') => update((d) => ({ ...d, settings: { ...d.settings, theme } })),
    [update],
  );

  const resetAll = useCallback(() => {
    clearDb();
    setDb(emptyDb());
  }, [setDb]);

  const loadDemo = useCallback(() => {
    clearDb();
    setDb(seedDb());
  }, [setDb]);

  const importBackup = useCallback(
    (json: string) => {
      const parsed = normalize(JSON.parse(json));
      if (!parsed) throw new Error('Invalid backup file');
      setDb(parsed);
    },
    [setDb],
  );

  const billsList = db?.bills;
  const customerStats = useCallback(
    (customerId: string): CustomerStats => {
      const bills = (billsList || []).filter((b) => b.customerId === customerId);
      const totalSpent = round2(bills.reduce((s, b) => s + num(b.total), 0));
      const totalPaid = round2(bills.reduce((s, b) => s + num(b.amountPaid), 0));
      const balance = round2(bills.reduce((s, b) => s + num(b.balance), 0));
      const lastVisit = bills.reduce((latest, b) => (b.date > latest ? b.date : latest), '');
      return { billCount: bills.length, totalSpent, totalPaid, balance, lastVisit, bills };
    },
    [billsList],
  );

  const lowStockProducts = useMemo(
    () => (db ? db.products.filter((p) => num(p.stock) <= num(p.lowStock ?? db.settings.lowStockThreshold)) : []),
    [db],
  );

  const value = useMemo<Store | null>(
    () =>
      db && {
        db,
        settings: db.settings,
        customers: db.customers,
        products: db.products,
        bills: db.bills,
        theme: db.settings.theme === 'dark' ? dark : light,
        addCustomer,
        updateCustomer,
        deleteCustomer,
        addProduct,
        updateProduct,
        deleteProduct,
        adjustStock,
        saveBill,
        deleteBill,
        updateSettings,
        setTheme,
        resetAll,
        loadDemo,
        importBackup,
        customerStats,
        lowStockProducts,
        nextInvoiceNo: () => nextInvoiceNo(db.settings.invoicePrefix, (db.meta.invoiceSeq || 0) + 1),
      },
    [
      db,
      addCustomer,
      updateCustomer,
      deleteCustomer,
      addProduct,
      updateProduct,
      deleteProduct,
      adjustStock,
      saveBill,
      deleteBill,
      updateSettings,
      setTheme,
      resetAll,
      loadDemo,
      importBackup,
      customerStats,
      lowStockProducts,
    ],
  );

  if (!value) return null;
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
