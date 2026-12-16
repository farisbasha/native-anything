// Small helpers that reproduce Java and Spring behaviour the original depends on.

export const isEmpty = (v: string | null | undefined): boolean => v === null || v === undefined || v === '';

export function javaStringHash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return h;
}

/**
 * Iteration order of `new HashSet<>(list)` for strings (OpenJDK 11). The original builds an article's tags
 * from a HashSet, so the order tags are stored and returned in is the HashMap bucket order, not request order.
 */
export function javaHashSetOrder(items: (string | null)[]): (string | null)[] {
  const unique: (string | null)[] = [];
  for (const x of items) if (!unique.includes(x)) unique.push(x);
  const wanted = Math.max(Math.floor(items.length / 0.75) + 1, 16);
  let n = 1;
  while (n < wanted) n <<= 1;
  const buckets: (string | null)[][] = Array.from({ length: n }, () => []);
  for (const x of unique) {
    const h = x === null ? 0 : javaStringHash(x);
    buckets[(h ^ (h >>> 16)) & (n - 1)].push(x);
  }
  return buckets.flat();
}

/** `Article.toSlug`: lower case, then runs of `& | U+FE30..U+FFA0 ' " whitespace ? , .` become one dash. */
export function toSlug(title: string): string {
  return title.toLowerCase().replace(/[&|︰-ﾠ’” \t\n\x0B\f\r?,.]+/g, '-');
}

/** Spring's String to int conversion for `@RequestParam int`: all whitespace dropped, hex allowed, int32 range. */
export function parseSpringInt(text: string): number | undefined {
  const t = text.replace(/\s+/g, '');
  let v: number;
  if (/^[+-]?(0[xX]|#)[0-9a-fA-F]+$/.test(t)) {
    const neg = t.startsWith('-');
    const digits = t.replace(/^[+-]/, '').replace(/^(0[xX]|#)/, '');
    v = parseInt(digits, 16) * (neg ? -1 : 1);
  } else if (/^[+-]?\d+$/.test(t)) {
    v = Number(t);
  } else return undefined;
  if (!Number.isInteger(v) || v < -2147483648 || v > 2147483647) return undefined;
  return v;
}

const LOCAL_ATOM = "[a-z0-9!#$%&'*+/=?^_`{|}~\\u0080-\\uFFFF-]+";
const LOCAL = new RegExp(`^${LOCAL_ATOM}(\\.${LOCAL_ATOM})*$`, 'i');
const LABEL = '[a-z0-9\\u0080-\\uFFFF](?:[a-z0-9\\u0080-\\uFFFF-]{0,61}[a-z0-9\\u0080-\\uFFFF])?';
const DOMAIN = new RegExp(`^${LABEL}(\\.${LABEL})*$`, 'i');
const IPV4 = /^\[(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\]$/;

/** Close to Hibernate Validator's `@Email` (null and empty are valid, `a@b` is valid). */
export function isEmail(v: string | null): boolean {
  if (v === null || v === '') return true;
  const at = v.lastIndexOf('@');
  if (at === -1) return false;
  const local = v.slice(0, at);
  const domain = v.slice(at + 1);
  if (local.length > 64 || domain.length > 255) return false;
  if (!(LOCAL.test(local) || /^"([^"\\]|\\.)*"$/.test(local))) return false;
  const ip = IPV4.exec(domain);
  if (ip) return ip.slice(1).every((x) => Number(x) <= 255);
  return DOMAIN.test(domain);
}

const BCRYPT_PATTERN = /^\$2([ayb])?\$(\d\d)\$[./0-9A-Za-z]{53}/;
export const looksLikeBcrypt = (s: string | null): boolean => !!s && BCRYPT_PATTERN.test(s);
