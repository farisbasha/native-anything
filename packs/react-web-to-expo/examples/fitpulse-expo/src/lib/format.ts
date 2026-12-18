// determinism.07: the web formats with toLocaleDateString / toLocaleString in the driver's locale data ('en-IN', 'en') and zone (UTC).
// Hermes uses the phone's locale data and zone, so every string the original builds with Intl is built here by hand from the UTC parts.

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const d = (x: Date | string | number) => new Date(x);

/** Number.prototype.toLocaleString('en-IN'): Indian grouping (3, then 2), at most 3 fraction digits. */
export function inNum(n: number, minFraction = 0): string {
  const neg = n < 0;
  let s = Math.abs(n).toFixed(Math.max(3, minFraction));
  let [int, frac] = s.split('.');
  frac = (frac || '').replace(/0+$/, '');
  while (frac.length < minFraction) frac += '0';
  // round to 3 digits like Intl (toFixed(3) above already did)
  let head = int;
  let grouped = '';
  if (head.length > 3) {
    grouped = ',' + head.slice(-3);
    head = head.slice(0, -3);
    while (head.length > 2) {
      grouped = ',' + head.slice(-2) + grouped;
      head = head.slice(0, -2);
    }
    grouped = head + grouped;
  } else grouped = head;
  return (neg ? '-' : '') + grouped + (frac ? '.' + frac : '');
}

/** toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }) */
export const longDay = (x: Date | string) => `${WEEKDAYS[d(x).getUTCDay()]}, ${d(x).getUTCDate()} ${MONTHS[d(x).getUTCMonth()]}`;
/** toLocaleDateString('en', { weekday: 'short' }) */
export const shortWeekday = (x: Date | string) => WEEKDAYS[d(x).getUTCDay()].slice(0, 3);
/** toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) */
export const monthYear = (x: Date | string) => `${MONTHS[d(x).getUTCMonth()]} ${d(x).getUTCFullYear()}`;
/** toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) */
export const shortMonthYear = (x: Date | string) => `${MONTHS[d(x).getUTCMonth()].slice(0, 3)} ${d(x).getUTCFullYear()}`;
/** toLocaleDateString('en-IN', { month: 'short' }) */
export const shortMonth = (x: Date | string) => MONTHS[d(x).getUTCMonth()].slice(0, 3);
/** toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) */
export const dayShortMonth = (x: Date | string) => `${d(x).getUTCDate()} ${shortMonth(x)}`;
/** toLocaleDateString('en-IN') */
export const numericDate = (x: Date | string) => `${d(x).getUTCDate()}/${d(x).getUTCMonth() + 1}/${d(x).getUTCFullYear()}`;

function clock(x: Date | string, seconds: boolean, pad: boolean) {
  const h24 = d(x).getUTCHours();
  const h = h24 % 12 || 12;
  const mm = String(d(x).getUTCMinutes()).padStart(2, '0');
  const ss = String(d(x).getUTCSeconds()).padStart(2, '0');
  return `${pad ? String(h).padStart(2, '0') : h}:${mm}${seconds ? ':' + ss : ''} ${h24 < 12 ? 'am' : 'pm'}`;
}
/** toLocaleString('en-IN') */
export const dateTime = (x: Date | string) => `${numericDate(x)}, ${clock(x, true, false)}`;
/** toLocaleString('en-IN', { weekday: 'long', hour: '2-digit', minute: '2-digit' }) */
export const weekdayTime = (x: Date | string) => `${WEEKDAYS[d(x).getUTCDay()]} ${clock(x, false, true)}`;
