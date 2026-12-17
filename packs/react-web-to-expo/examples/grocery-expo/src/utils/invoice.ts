// Port of src/utils/invoice.js (pure, unchanged apart from types).
import { round2, num } from './format';
import type { Accessory, BillItem } from '../types';

export function accessoryTotal(it: Partial<BillItem>): number {
  return round2((it.accessories || []).reduce((sum: number, a: Accessory) => sum + round2(num(a.qty) * num(a.price)), 0));
}

export function itemGross(it: Partial<BillItem>): number {
  return round2(num(it.qty) * num(it.price));
}

export function itemDiscount(it: Partial<BillItem>): number {
  const gross = itemGross(it);
  const disc = round2(num(it.itemDiscount));
  if (disc < 0) return 0;
  if (disc > gross) return gross;
  return disc;
}

export function lineTotal(it: Partial<BillItem>): number {
  return round2(Math.max(0, itemGross(it) - itemDiscount(it)) + accessoryTotal(it));
}

export interface Totals {
  subtotal: number;
  itemDiscountTotal: number;
  discountAmount: number;
  taxAmount: number;
  total: number;
  rawTotal: number;
  roundOffAmount: number;
  taxable: number;
  afterItemDiscount: number;
}

export function computeTotals({
  items = [],
  discountType = 'flat',
  discountValue = 0,
  taxRate = 0,
  shipping = 0,
  roundOff = false,
}: {
  items?: Partial<BillItem>[];
  discountType?: string;
  discountValue?: unknown;
  taxRate?: unknown;
  shipping?: unknown;
  roundOff?: boolean;
}): Totals {
  const subtotal = round2(items.reduce((sum, it) => sum + itemGross(it) + accessoryTotal(it), 0));
  const itemDiscountTotal = round2(items.reduce((sum, it) => sum + itemDiscount(it), 0));
  const afterItemDiscount = round2(subtotal - itemDiscountTotal);

  let discountAmount =
    discountType === 'percent' ? round2((afterItemDiscount * num(discountValue)) / 100) : round2(num(discountValue));

  if (discountAmount > afterItemDiscount) discountAmount = afterItemDiscount;
  if (discountAmount < 0) discountAmount = 0;

  const taxable = round2(afterItemDiscount - discountAmount);
  const taxAmount = round2((taxable * num(taxRate)) / 100);
  const ship = round2(num(shipping));
  const rawTotal = round2(taxable + taxAmount + ship);
  const total = roundOff ? Math.round(rawTotal) : rawTotal;
  const roundOffAmount = round2(total - rawTotal);

  return { subtotal, itemDiscountTotal, discountAmount, taxAmount, total, rawTotal, roundOffAmount, taxable, afterItemDiscount };
}

export function nextInvoiceNo(prefix: string | undefined, seq: number): string {
  const p = (prefix && String(prefix).trim()) || 'INV';
  return `${p}-${String(Math.max(1, Math.floor(seq))).padStart(4, '0')}`;
}

export function paymentStatus(total: unknown, amountPaid: unknown): { status: 'paid' | 'partial' | 'unpaid'; balance: number } {
  const t = round2(num(total));
  const paid = round2(num(amountPaid));
  const balance = round2(t - paid);
  if (balance <= 0.005) return { status: 'paid', balance: 0 };
  if (paid > 0) return { status: 'partial', balance };
  return { status: 'unpaid', balance };
}
