// Port of src/utils/format.js. Dates and numbers are formatted by hand from UTC parts (determinism.07): the web driver
// runs in en-US and UTC, Hermes uses the phone's locale data and zone.

export function round2(n: unknown): number {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.round((v + Number.EPSILON) * 100) / 100;
}

export function num(n: unknown): number {
  const v = Number(n);
  return Number.isFinite(v) ? v : 0;
}

// Unique id (no external deps). determinism.08: no crypto.randomUUID in Hermes; the original's id needs none.
export function uid(): string {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-5);
}

/** `toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })` in en-US, by hand. */
function grouped(abs: number): string {
  const [int, dec] = abs.toFixed(2).split('.');
  return `${int.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${dec}`;
}

export function money(n: unknown, symbol = '₹'): string {
  const v = num(n);
  return `${v < 0 ? '-' : ''}${symbol}${grouped(Math.abs(v))}`;
}

export function qty(n: unknown): string {
  const v = num(n);
  return Number.isInteger(v) ? String(v) : v.toFixed(2);
}

export function todayISO(): string {
  return isoDate(new Date());
}

export function isoDate(d: Date | string): string {
  const dt = d instanceof Date ? d : new Date(d);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const day = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A date-only ISO string is midnight of that day (the original appends T00:00:00); here in UTC, as the driver's zone. */
function parse(iso: string): Date {
  return new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
}

/** en-US `{ day: '2-digit', month: 'short', year: 'numeric' }`: "Mar 01, 2026". */
export function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = parse(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${MONTHS[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2, '0')}, ${d.getUTCFullYear()}`;
}

/** en-US `{ day: '2-digit', month: 'short' }`: "Mar 01". */
export function shortDay(iso?: string | null): string {
  if (!iso) return '';
  const d = parse(String(iso));
  if (Number.isNaN(d.getTime())) return String(iso);
  return `${MONTHS[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2, '0')}`;
}

export function daysAgoISO(n: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return isoDate(d);
}

// Build an array of the last n days (oldest first) as ISO date strings.
export function lastNDays(n: number): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - i);
    out.push(isoDate(d));
  }
  return out;
}

export function initials(name?: string): string {
  if (!name) return '?';
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// ---- number to words (for invoice "amount in words") ----
const ONES = [
  'Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function under1000(n: number): string {
  const parts: string[] = [];
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  if (hundreds) parts.push(`${ONES[hundreds]} Hundred`);
  if (rest) {
    if (rest < 20) parts.push(ONES[rest]);
    else {
      const t = Math.floor(rest / 10);
      const o = rest % 10;
      parts.push(o ? `${TENS[t]}-${ONES[o]}` : TENS[t]);
    }
  }
  return parts.join(' ');
}

const SCALES = [
  { value: 1_000_000_000, label: 'Billion' },
  { value: 1_000_000, label: 'Million' },
  { value: 1_000, label: 'Thousand' },
];

export function numberToWords(value: unknown): string {
  const n = Math.floor(Math.abs(num(value)));
  if (n === 0) return 'Zero';
  let remaining = n;
  const parts: string[] = [];
  for (const { value: scale, label } of SCALES) {
    if (remaining >= scale) {
      const count = Math.floor(remaining / scale);
      parts.push(`${under1000(count)} ${label}`);
      remaining %= scale;
    }
  }
  if (remaining) parts.push(under1000(remaining));
  return parts.join(' ');
}

export function amountInWords(value: unknown, { currency = '' }: { currency?: string } = {}): string {
  const v = num(value);
  const negative = v < 0;
  const abs = Math.abs(v);
  const whole = Math.floor(abs + 1e-9);
  const cents = Math.round((abs - whole) * 100);
  let words = numberToWords(whole);
  if (cents) words += ` and ${cents}/100`;
  if (currency) words = `${currency} ${words}`;
  words += ' Only';
  return negative ? `Minus ${words}` : words;
}
