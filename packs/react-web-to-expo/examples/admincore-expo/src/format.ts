// determinism.07: the original formats with Intl in the browser's locale (en-US) and zone (UTC under the web driver). Hermes uses
// the phone's locale data and zone, so the English strings are built by hand from the same parts. Arabic keeps Intl.
import type { Locale } from './core/model';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** new Intl.NumberFormat(locale).format(n) */
export function formatNumber(locale: Locale, value: number): string {
  if (locale !== 'en') return new Intl.NumberFormat(locale).format(value);
  const [whole, fraction] = String(Math.abs(value)).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (value < 0 ? '-' : '') + grouped + (fraction ? '.' + fraction.slice(0, 3) : '');
}

/** new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(ratio) */
export function formatPercent(locale: Locale, ratio: number): string {
  if (locale !== 'en') return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(ratio);
  return formatNumber(locale, Math.round(ratio * 100)) + '%';
}

/** { dateStyle: 'medium' }: "Feb 26, 2026" */
export function formatDate(locale: Locale, date: Date): string {
  if (locale !== 'en') return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date);
  return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

/** { dateStyle: 'medium', timeStyle: 'short' }: "Mar 2, 2026, 9:00 AM" */
export function formatDateTime(locale: Locale, date: Date): string {
  if (locale !== 'en') return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${formatDate(locale, date)}, ${hours % 12 === 0 ? 12 : hours % 12}:${minutes} ${hours < 12 ? 'AM' : 'PM'}`;
}

/** { month: 'short', day: 'numeric' }: "Feb 1" */
export function formatMonthDay(locale: Locale, date: Date): string {
  if (locale !== 'en') return new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(date);
  return `${MONTHS[date.getMonth()]} ${date.getDate()}`;
}
