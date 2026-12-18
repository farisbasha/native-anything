// determinism.07: `toLocaleString('en-IN', ...)` formatted by hand, so the string does not depend on the phone's Intl data.
// en-IN groups the last three digits, then pairs (1,00,000); the default maximum is 3 fraction digits, rounding half away from zero.

function round(value: number, digits: number): number {
  const f = 10 ** digits;
  return (Math.sign(value) * Math.round(Math.abs(value) * f + Number.EPSILON)) / f;
}

function groupIN(int: string): string {
  if (int.length <= 3) return int;
  const last = int.slice(-3);
  let rest = int.slice(0, -3);
  const parts: string[] = [];
  while (rest.length > 2) {
    parts.unshift(rest.slice(-2));
    rest = rest.slice(0, -2);
  }
  if (rest) parts.unshift(rest);
  return `${parts.join(',')},${last}`;
}

export function toLocaleIN(value: number, opts: { minimumFractionDigits?: number; maximumFractionDigits?: number } = {}): string {
  const min = opts.minimumFractionDigits ?? 0;
  const max = Math.max(opts.maximumFractionDigits ?? 3, min);
  if (!Number.isFinite(value)) return String(value);
  const r = round(value, max);
  const neg = r < 0;
  let [int, frac = ''] = Math.abs(r).toFixed(max).split('.');
  frac = frac.replace(/0+$/, '');
  while (frac.length < min) frac += '0';
  const body = groupIN(int) + (frac ? `.${frac}` : '');
  return neg && r !== 0 ? `-${body}` : body;
}

/** `date.toLocaleString('en-IN', { month: 'short', year: 'numeric' })`: "Dec 2026". */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function monthYearIN(year: number, monthIndex: number): string {
  return `${MONTHS[monthIndex]} ${year}`;
}

/** `new Date().toISOString().slice(0, 10)` (UTC), as the original computes it. */
export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}
