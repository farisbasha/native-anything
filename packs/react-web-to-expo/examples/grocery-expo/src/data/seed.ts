// Port of src/data/seed.js. The customer, product and bill rows are copied verbatim from the original; dates are computed
// in UTC (determinism.07) from the frozen clock (determinism.01).
import { uid, isoDate, round2 } from '../utils/format';
import { computeTotals, paymentStatus, nextInvoiceNo } from '../utils/invoice';
import type { Bill, Customer, Db, Product, Settings } from '../types';

export const defaultSettings: Settings = {
  shopName: 'GroceryMart',
  tagline: 'Fresh groceries, honest billing',
  address: '12 Market Road, Sector 4',
  city: 'New Delhi',
  state: 'Delhi',
  pincode: '110001',
  phone: '+91 98765 43210',
  email: 'hello@grocerymart.in',
  gstin: '07AAAAA0000A1Z5',
  currency: 'INR',
  currencySymbol: '₹',
  taxRate: 5,
  invoicePrefix: 'INV',
  lowStockThreshold: 10,
  theme: 'light',
};

export function emptyDb(): Db {
  return {
    customers: [],
    products: [],
    bills: [],
    settings: { ...defaultSettings },
    meta: { invoiceSeq: 0 },
  };
}

export const CATEGORIES = ['Produce', 'Dairy', 'Bakery', 'Staples', 'Snacks', 'Beverages', 'Household', 'Personal Care', 'Accessories'];

interface BillSeed {
  customer: Customer | null;
  dateN: number;
  items: [string, number, number][];
  discountType?: string;
  discountValue?: number;
  taxRate?: number;
  paymentMethod?: string;
  payFull?: boolean;
  amountPaid?: number | null;
  notes?: string;
}

export function seedDb(): Db {
  const now = new Date();
  const daysAgo = (n: number) => {
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() - n);
    return d.toISOString();
  };
  const day = (n: number) => isoDate(new Date(daysAgo(n)));

  const customers = [
    { name: 'Ananya Sharma', phone: '+91 98100 11111', email: 'ananya.sharma@email.com', address: '44 Green Park', city: 'New Delhi', state: 'Delhi', pincode: '110016', gstin: '', notes: 'Prefers weekly delivery on Saturdays.' },
    { name: 'Rahul Verma', phone: '+91 98200 22222', email: 'rahul.verma@email.com', address: '7 Sector 21', city: 'Gurugram', state: 'Haryana', pincode: '122016', gstin: '06BBBBB1111B1Z2', notes: 'Bulk buyer.' },
    { name: 'Priya Nair', phone: '+91 98300 33333', email: 'priya.nair@email.com', address: '22 MG Road', city: 'Bengaluru', state: 'Karnataka', pincode: '560001', gstin: '', notes: '' },
    { name: 'Amit Patel', phone: '+91 98400 44444', email: 'amit.patel@email.com', address: '9 CG Road', city: 'Ahmedabad', state: 'Gujarat', pincode: '380009', gstin: '24CCCCC2222C1Z3', notes: 'Corporate account.' },
    { name: 'Sneha Reddy', phone: '+91 98500 55555', email: 'sneha.reddy@email.com', address: '31 Banjara Hills', city: 'Hyderabad', state: 'Telangana', pincode: '500034', gstin: '', notes: '' },
    { name: 'Vikram Singh', phone: '+91 98600 66666', email: 'vikram.singh@email.com', address: '5 Civil Lines', city: 'Jaipur', state: 'Rajasthan', pincode: '302006', gstin: '', notes: 'Monthly groceries.' },
    { name: 'Meera Joshi', phone: '+91 98700 77777', email: 'meera.joshi@email.com', address: '18 Park Street', city: 'Kolkata', state: 'West Bengal', pincode: '700016', gstin: '', notes: '' },
    { name: 'Rohan Das', phone: '+91 98800 88888', email: 'rohan.das@email.com', address: '3 Anna Nagar', city: 'Chennai', state: 'Tamil Nadu', pincode: '600040', gstin: '', notes: 'New customer.' },
  ].map((c, i): Customer => ({ id: uid(), createdAt: daysAgo(60 - i * 5), updatedAt: daysAgo(60 - i * 5), ...c }))

  const products = [
    { name: 'Basmati Rice', sku: 'STP-RICE-5', category: 'Staples', unit: 'kg', price: 120, cost: 95, stock: 120, lowStock: 15 },
    { name: 'Whole Wheat Atta', sku: 'STP-ATTA-5', category: 'Staples', unit: 'kg', price: 55, cost: 42, stock: 85, lowStock: 20 },
    { name: 'Toor Dal', sku: 'STP-DAL-1', category: 'Staples', unit: 'kg', price: 145, cost: 118, stock: 48, lowStock: 10 },
    { name: 'Sunflower Oil', sku: 'STP-OIL-1', category: 'Staples', unit: 'ltr', price: 135, cost: 110, stock: 60, lowStock: 12 },
    { name: 'Sugar', sku: 'STP-SUG-1', category: 'Staples', unit: 'kg', price: 48, cost: 38, stock: 200, lowStock: 25 },
    { name: 'Salt', sku: 'STP-SAL-1', category: 'Staples', unit: 'kg', price: 22, cost: 14, stock: 300, lowStock: 30 },
    { name: 'Tomatoes', sku: 'PRD-TOM', category: 'Produce', unit: 'kg', price: 40, cost: 25, stock: 35, lowStock: 8 },
    { name: 'Onions', sku: 'PRD-ONI', category: 'Produce', unit: 'kg', price: 32, cost: 20, stock: 90, lowStock: 15 },
    { name: 'Potatoes', sku: 'PRD-POT', category: 'Produce', unit: 'kg', price: 28, cost: 18, stock: 110, lowStock: 15 },
    { name: 'Bananas', sku: 'PRD-BAN', category: 'Produce', unit: 'dozen', price: 50, cost: 35, stock: 40, lowStock: 6 },
    { name: 'Apples', sku: 'PRD-APP', category: 'Produce', unit: 'kg', price: 180, cost: 140, stock: 25, lowStock: 5 },
    { name: 'Carrots', sku: 'PRD-CAR', category: 'Produce', unit: 'kg', price: 45, cost: 30, stock: 18, lowStock: 5 },
    { name: 'Spinach', sku: 'PRD-SPN', category: 'Produce', unit: 'bunch', price: 25, cost: 12, stock: 30, lowStock: 8 },
    { name: 'Fresh Milk', sku: 'DRY-MLK-1', category: 'Dairy', unit: 'ltr', price: 62, cost: 50, stock: 70, lowStock: 10 },
    { name: 'Curd / Yogurt', sku: 'DRY-CUR-1', category: 'Dairy', unit: 'kg', price: 60, cost: 45, stock: 45, lowStock: 8 },
    { name: 'Paneer', sku: 'DRY-PAN-1', category: 'Dairy', unit: 'kg', price: 320, cost: 260, stock: 12, lowStock: 4 },
    { name: 'Butter', sku: 'DRY-BUT-1', category: 'Dairy', unit: 'kg', price: 520, cost: 430, stock: 8, lowStock: 3 },
    { name: 'Cheese Slices', sku: 'DRY-CHS-1', category: 'Dairy', unit: 'pack', price: 110, cost: 85, stock: 20, lowStock: 5 },
    { name: 'Whole Wheat Bread', sku: 'BKY-BRD-1', category: 'Bakery', unit: 'pack', price: 45, cost: 30, stock: 24, lowStock: 6 },
    { name: 'Sandwich Buns', sku: 'BKY-BUN-1', category: 'Bakery', unit: 'pack', price: 50, cost: 35, stock: 18, lowStock: 6 },
    { name: 'Butter Cookies', sku: 'SNK-CKE-1', category: 'Snacks', unit: 'pack', price: 60, cost: 42, stock: 50, lowStock: 10 },
    { name: 'Potato Chips', sku: 'SNK-CHP-1', category: 'Snacks', unit: 'pack', price: 20, cost: 12, stock: 100, lowStock: 20 },
    { name: 'Mixed Nuts', sku: 'SNK-NUT-1', category: 'Snacks', unit: 'pack', price: 250, cost: 190, stock: 15, lowStock: 4 },
    { name: 'Green Tea', sku: 'BEV-TEA-1', category: 'Beverages', unit: 'box', price: 180, cost: 140, stock: 30, lowStock: 6 },
    { name: 'Coffee', sku: 'BEV-COF-1', category: 'Beverages', unit: 'pack', price: 320, cost: 250, stock: 14, lowStock: 4 },
    { name: 'Packaged Juice', sku: 'BEV-JUI-1', category: 'Beverages', unit: 'pack', price: 90, cost: 65, stock: 40, lowStock: 8 },
    { name: 'Dishwash Liquid', sku: 'HHD-DSH-1', category: 'Household', unit: 'bottle', price: 95, cost: 65, stock: 35, lowStock: 8 },
    { name: 'Detergent Powder', sku: 'HHD-DET-1', category: 'Household', unit: 'kg', price: 110, cost: 80, stock: 25, lowStock: 6 },
    { name: 'Toilet Paper', sku: 'HHD-TP-1', category: 'Household', unit: 'roll', price: 45, cost: 30, stock: 60, lowStock: 12 },
    { name: 'Toothpaste', sku: 'PRS-TPS-1', category: 'Personal Care', unit: 'tube', price: 75, cost: 50, stock: 40, lowStock: 8 },
    { name: 'Shampoo', sku: 'PRS-SHP-1', category: 'Personal Care', unit: 'bottle', price: 180, cost: 130, stock: 22, lowStock: 5 },
    // Accessories — extras that can be bundled onto any bill item
    { name: 'Shopping Bag', sku: 'ACC-BAG-1', category: 'Accessories', unit: 'pcs', price: 5, cost: 2, stock: 500, lowStock: 50, isAccessory: true },
    { name: 'Paper Bag', sku: 'ACC-BAG-2', category: 'Accessories', unit: 'pcs', price: 2, cost: 1, stock: 800, lowStock: 100, isAccessory: true },
    { name: 'Gift Wrap', sku: 'ACC-WRP-1', category: 'Accessories', unit: 'pcs', price: 20, cost: 10, stock: 120, lowStock: 20, isAccessory: true },
    { name: 'Cutlery Set', sku: 'ACC-CUT-1', category: 'Accessories', unit: 'pcs', price: 10, cost: 5, stock: 200, lowStock: 25, isAccessory: true },
    { name: 'Ice Bag', sku: 'ACC-ICE-1', category: 'Accessories', unit: 'pcs', price: 10, cost: 3, stock: 300, lowStock: 40, isAccessory: true },
    { name: 'Silica Gel Pack', sku: 'ACC-SIL-1', category: 'Accessories', unit: 'pcs', price: 1, cost: 0.4, stock: 1000, lowStock: 100, isAccessory: true },
    { name: 'Sticker / Label', sku: 'ACC-LBL-1', category: 'Accessories', unit: 'pcs', price: 1, cost: 0.2, stock: 1000, lowStock: 100, isAccessory: true },
    { name: 'Carry Box', sku: 'ACC-BOX-1', category: 'Accessories', unit: 'pcs', price: 15, cost: 8, stock: 150, lowStock: 20, isAccessory: true },
  ].map((p): Product => ({ id: uid(), createdAt: daysAgo(90), updatedAt: daysAgo(90), isAccessory: false, ...p }))

  const byName = (n: string) => products.find((p) => p.name === n);
  const cust = (i: number) => customers[i];

  // Build a handful of realistic historical bills (does not mutate stock).
  const bills: Bill[] = [];
  let seq = 0;
  const addBill = ({ customer, dateN, items, discountType = 'flat', discountValue = 0, taxRate = defaultSettings.taxRate, paymentMethod = 'Cash', payFull = true, amountPaid = null, notes = '' }: BillSeed) => {
    const lineItems = items.map(([name, qty, price]) => {
      const prod = byName(name);
      return { id: uid(), productId: prod ? prod.id : null, name, unit: prod ? prod.unit : '', qty, price };
    });
    const totals = computeTotals({ items: lineItems, discountType, discountValue, taxRate, shipping: 0 });
    seq += 1;
    const amountPaidVal = amountPaid != null ? amountPaid : payFull ? totals.total : 0;
    const { status, balance } = paymentStatus(totals.total, amountPaidVal);
    bills.push({
      id: uid(),
      invoiceNo: nextInvoiceNo(defaultSettings.invoicePrefix, seq),
      date: day(dateN),
      createdAt: daysAgo(dateN),
      updatedAt: daysAgo(dateN),
      customerId: customer ? customer.id : null,
      customerName: customer ? customer.name : 'Walk-in Customer',
      customerPhone: customer ? customer.phone : '',
      customerAddress: customer ? [customer.address, customer.city].filter(Boolean).join(', ') : '',
      items: lineItems,
      discountType,
      discountValue,
      taxRate,
      shipping: 0,
      ...totals,
      amountPaid: round2(amountPaidVal),
      balance,
      status,
      paymentMethod,
      notes,
    });
  };

  addBill({ customer: cust(0), dateN: 1, paymentMethod: 'UPI', items: [['Basmati Rice', 5, 120], ['Tomatoes', 2, 40], ['Fresh Milk', 4, 62], ['Whole Wheat Bread', 2, 45]] })
  addBill({ customer: cust(1), dateN: 2, paymentMethod: 'Card', discountType: 'percent', discountValue: 10, items: [['Sunflower Oil', 5, 135], ['Sugar', 10, 48], ['Toor Dal', 3, 145], ['Basmati Rice', 10, 120]] })
  addBill({ customer: cust(2), dateN: 3, paymentMethod: 'Cash', items: [['Bananas', 3, 50], ['Apples', 1, 180], ['Paneer', 1, 320], ['Curd / Yogurt', 2, 60]] })
  addBill({ customer: cust(3), dateN: 4, paymentMethod: 'Card', payFull: false, amountPaid: 500, items: [['Detergent Powder', 4, 110], ['Toilet Paper', 6, 45], ['Dishwash Liquid', 3, 95], ['Toothpaste', 2, 75]] })
  addBill({ customer: cust(4), dateN: 5, paymentMethod: 'UPI', items: [['Potato Chips', 5, 20], ['Green Tea', 1, 180], ['Butter Cookies', 2, 60]], discountType: 'flat', discountValue: 25 })
  addBill({ customer: null, dateN: 6, paymentMethod: 'Cash', items: [['Onions', 2, 32], ['Potatoes', 3, 28], ['Tomatoes', 1, 40]], taxRate: 0 })
  addBill({ customer: cust(5), dateN: 8, paymentMethod: 'Card', items: [['Whole Wheat Atta', 10, 55], ['Toor Dal', 2, 145], ['Salt', 1, 22], ['Sugar', 5, 48]] })
  addBill({ customer: cust(6), dateN: 10, paymentMethod: 'Cash', payFull: false, amountPaid: 0, items: [['Coffee', 1, 320], ['Butter', 1, 520]], notes: 'Payment due in 7 days.' })

  return {
    customers,
    products,
    bills,
    settings: { ...defaultSettings },
    meta: { invoiceSeq: seq },
  };
}
