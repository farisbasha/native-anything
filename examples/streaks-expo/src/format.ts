// lib/core/format.dart
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Dart's DateTime.weekday: Monday = 1 .. Sunday = 7. */
export const weekday = (d: Date): number => (d.getDay() === 0 ? 7 : d.getDay());
export const weekdayShort = (d: Date): string => weekdays[weekday(d) - 1];
export const weekdayLetter = (d: Date): string => weekdays[weekday(d) - 1][0];
export const dateLong = (d: Date): string => `${weekdayShort(d)}, ${months[d.getMonth()]} ${d.getDate()}`;
export const days = (n: number): string => (n === 1 ? '1 day' : `${n} days`);
export const sameDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
