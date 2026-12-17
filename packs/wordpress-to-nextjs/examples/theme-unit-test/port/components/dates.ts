// Dates as WordPress writes them on this site (timezone UTC, date_format "F j, Y", time_format "g:i a").
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const parts = (d: string) => {
  const [date, time = '00:00:00'] = d.split(' ');
  const [y, m, day] = date.split('-').map(Number);
  const [h, min, s] = time.split(':').map(Number);
  return { y, m, day, h, min, s };
};
/** "F j, Y": January 7, 2012 */
export const fmtDate = (d: string) => {
  const p = parts(d);
  return `${MONTHS[p.m - 1]} ${p.day}, ${p.y}`;
};
/** "g:i a": 10:18 am */
export const fmtTime = (d: string) => {
  const p = parts(d);
  const h12 = p.h % 12 === 0 ? 12 : p.h % 12;
  return `${h12}:${String(p.min).padStart(2, '0')} ${p.h < 12 ? 'am' : 'pm'}`;
};
/** DATE_W3C in UTC: 2012-01-07T07:07:21+00:00 */
export const iso = (d: string) => `${d.replace(' ', 'T')}+00:00`;
/** "F Y": January 2012 */
export const monthName = (y: string, m: string) => `${MONTHS[Number(m) - 1]} ${y}`;
/** RFC 822 for RSS: Sat, 07 Jan 2012 07:07:21 +0000 */
export const rfc822 = (d: string) => {
  const p = parts(d);
  const dt = new Date(Date.UTC(p.y, p.m - 1, p.day, p.h, p.min, p.s));
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const two = (n: number) => String(n).padStart(2, '0');
  return `${days[dt.getUTCDay()]}, ${two(p.day)} ${MONTHS[p.m - 1].slice(0, 3)} ${p.y} ${two(p.h)}:${two(p.min)}:${two(p.s)} +0000`;
};
