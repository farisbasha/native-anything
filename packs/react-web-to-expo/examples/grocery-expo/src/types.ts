// Shapes of the original's localStorage database (README "How it works").

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  gstin: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  unit: string;
  price: number;
  cost: number;
  stock: number;
  lowStock?: number;
  isAccessory?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Accessory {
  id: string;
  productId: string | null;
  name: string;
  unit: string;
  qty: number | string;
  price: number | string;
}

export interface BillItem {
  id: string;
  productId: string | null;
  name: string;
  unit: string;
  qty: number | string;
  price: number | string;
  itemDiscount?: number | string;
  accessories?: Accessory[];
}

export interface Bill {
  id: string;
  invoiceNo: string;
  date: string;
  dueDate?: string;
  createdAt: string;
  updatedAt: string;
  customerId: string | null;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerGstin?: string;
  items: BillItem[];
  discountType: string;
  discountValue: number;
  taxRate: number;
  shipping: number;
  roundOff?: boolean;
  subtotal: number;
  itemDiscountTotal?: number;
  discountAmount: number;
  taxAmount: number;
  total: number;
  roundOffAmount?: number;
  amountPaid: number;
  balance: number;
  status: 'paid' | 'partial' | 'unpaid';
  paymentMethod: string;
  notes: string;
  terms?: string;
}

export interface Settings {
  shopName: string;
  tagline: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  email: string;
  gstin: string;
  currency: string;
  currencySymbol: string;
  taxRate: number;
  invoicePrefix: string;
  lowStockThreshold: number;
  theme: 'light' | 'dark';
}

export interface Db {
  customers: Customer[];
  products: Product[];
  bills: Bill[];
  settings: Settings;
  meta: { invoiceSeq: number };
}
