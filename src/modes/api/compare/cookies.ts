import { canonRelativeDate } from './headers.js';

/**
 * Set-Cookie comparison (opt-in: `normalise.cookies`). A cookie is reduced to its name and the SET of its
 * attributes; the value is never compared (it is a session token, a signature or a date). The lifetime is: `Max-Age`
 * by its number of seconds, `Expires` by its distance from the response's reference date in whole minutes (its own
 * `Date` header, else the time the harness received it: headers.ts `referenceDate`; the absolute date changes per run,
 * the lifetime it gives does not). Only without any reference (old recorded exchanges) is the presence of `Expires` kept. A deletion (`Max-Age` <= 0, `Expires` at the epoch or in the past) is its own token.
 * Deterministic and generic: nothing here knows an application or a framework.
 */

export interface CookieShape {
  name: string;
  /** Canonical attribute set, e.g. `HttpOnly; Path=/; SameSite=lax`. Empty string when the cookie has none. */
  attrs: string;
}

const DAY = 24 * 3600 * 1000;

/** `name=value; Attr; Attr=v` to a name and a canonical, order-independent attribute set. */
export function cookieShape(line: string, date?: string): CookieShape | undefined {
  const parts = line.split(';').map((p) => p.trim());
  const first = parts.shift() ?? '';
  const eq = first.indexOf('=');
  if (eq <= 0) return undefined;
  const name = first.slice(0, eq).trim();
  const set = new Set<string>();
  for (const p of parts) {
    if (!p) continue;
    const i = p.indexOf('=');
    const key = (i < 0 ? p : p.slice(0, i)).trim().toLowerCase();
    const val = i < 0 ? '' : p.slice(i + 1).trim();
    switch (key) {
      case 'httponly':
        set.add('HttpOnly');
        break;
      case 'secure':
        set.add('Secure');
        break;
      case 'partitioned':
        set.add('Partitioned');
        break;
      case 'samesite':
        set.add(`SameSite=${val.toLowerCase()}`);
        break;
      case 'path':
        set.add(`Path=${val}`);
        break;
      case 'domain':
        set.add(`Domain=${val.replace(/^\./, '').toLowerCase()}`);
        break;
      case 'max-age':
        set.add(
          Number(val) <= 0
            ? 'Max-Age=0'
            : Number.isFinite(Number(val))
              ? `Max-Age=${Number(val)}`
              : 'Max-Age',
        );
        break;
      case 'expires': {
        const t = Date.parse(val);
        if (Number.isFinite(t) && t <= DAY) set.add('Expires=epoch');
        else {
          const rel = date ? canonRelativeDate(val, { date }) : 'date';
          set.add(
            rel === 'date' ? 'Expires' : rel === 'expired' ? 'Expires=past' : `Expires=${rel.slice(5)}`,
          );
        }
        break;
      }
      default:
        set.add(key);
    }
  }
  const order = (a: string) =>
    ['HttpOnly', 'Secure', 'Partitioned', 'SameSite', 'Path', 'Domain', 'Max-Age', 'Expires'].findIndex((k) =>
      a.startsWith(k),
    );
  const attrs = [...set].sort((a, b) => order(a) - order(b) || (a < b ? -1 : a > b ? 1 : 0)).join('; ');
  return { name, attrs };
}

/** Every cookie name of a response with its attribute sets, in the order they were sent. */
export function cookieShapes(setCookies: string[] | undefined, date?: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const line of setCookies ?? []) {
    const s = cookieShape(line, date);
    if (!s) continue;
    const l = out.get(s.name) ?? [];
    l.push(s.attrs);
    out.set(s.name, l);
  }
  return out;
}

export interface CookieDiff {
  name: string;
  kind: 'missing' | 'extra' | 'attrs';
  old: string[];
  new: string[];
  /** Attributes in OLD that NEW lacks / that NEW adds (attrs only). */
  lost: string[];
  gained: string[];
}

const SECURITY = /^(HttpOnly|Secure|SameSite=(strict|lax))/;

/** True when NEW dropped a protection OLD had (HttpOnly, Secure, a SameSite that is not `none`). */
export const weakens = (d: CookieDiff): boolean => d.kind === 'attrs' && d.lost.some((a) => SECURITY.test(a));

/** `oDate`/`nDate`: each response's reference date (`referenceDate`), so an `Expires` reads as a lifetime. */
export function diffCookies(
  o: string[] | undefined,
  n: string[] | undefined,
  oDate?: string,
  nDate?: string,
): CookieDiff[] {
  const om = cookieShapes(o, oDate);
  const nm = cookieShapes(n, nDate);
  const out: CookieDiff[] = [];
  for (const name of [...new Set([...om.keys(), ...nm.keys()])].sort()) {
    const a = om.get(name);
    const b = nm.get(name);
    if (!b) out.push({ name, kind: 'missing', old: a ?? [], new: [], lost: [], gained: [] });
    else if (!a) out.push({ name, kind: 'extra', old: [], new: b, lost: [], gained: [] });
    else if (a.join(' | ') !== b.join(' | ')) {
      const sa = new Set(a.flatMap((x) => x.split('; ').filter(Boolean)));
      const sb = new Set(b.flatMap((x) => x.split('; ').filter(Boolean)));
      out.push({
        name,
        kind: 'attrs',
        old: a,
        new: b,
        lost: [...sa].filter((x) => !sb.has(x)),
        gained: [...sb].filter((x) => !sa.has(x)),
      });
    }
  }
  return out;
}
