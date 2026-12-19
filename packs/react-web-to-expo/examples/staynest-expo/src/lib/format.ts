// en-IN number and date strings, written out by hand (determinism.07): the original formats with toLocaleString('en-IN') and
// toLocaleDateString('en-IN') in the web driver's zone (UTC); Hermes uses the phone's locale data and zone.

/** Indian digit grouping of an integer: 1,19,045. */
export function inrDigits(n: number): string {
  const neg = n < 0;
  const s = String(Math.abs(Math.trunc(n)));
  let out = s;
  if (s.length > 3) {
    const last = s.slice(-3);
    let rest = s.slice(0, -3);
    const parts: string[] = [];
    while (rest.length > 2) {
      parts.unshift(rest.slice(-2));
      rest = rest.slice(0, -2);
    }
    if (rest) parts.unshift(rest);
    out = parts.join(',') + ',' + last;
  }
  return (neg ? '-' : '') + out;
}

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }): "Sat, 14 Mar". */
export const weekdayDayMonth = (iso: string) => {
  const d = new Date(iso);
  return `${WD[d.getUTCDay()]}, ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`;
};

/** toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }): "Mar 2026". */
export const monthYear = (iso: string) => {
  const d = new Date(iso);
  return `${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};

/** toLocaleDateString('en-IN') with no options: "2/3/2026" (day/month/year). */
export const dmy = (iso: string) => {
  const d = new Date(iso);
  return `${d.getUTCDate()}/${d.getUTCMonth() + 1}/${d.getUTCFullYear()}`;
};

/** toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }): "5 Mar 2026". */
export const dayMonthYear = (iso: string) => {
  const d = new Date(iso);
  return `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};

/** toLocaleString('en', { month: 'short' }) */
export const monthShort = (d: Date) => MON[d.getUTCMonth()];

/** Date.prototype.toDateString(): "Mon Mar 09 2026". */
export const dateString = (iso: string) => {
  const d = new Date(iso);
  return `${WD[d.getUTCDay()]} ${MON[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2, '0')} ${d.getUTCFullYear()}`;
};
