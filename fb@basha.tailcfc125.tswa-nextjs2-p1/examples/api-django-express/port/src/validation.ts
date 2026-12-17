import { Reply } from './errors.js';
import { validEmail } from './email.js';

/**
 * Ninja + pydantic v2 validation for the types this API uses. Errors are collected the way `validation_error_handler`
 * in `config/urls.py` groups them: `{ <last element of loc>: [messages] }`.
 */
export const MISSING: unique symbol = Symbol('missing');
export type Value = unknown | typeof MISSING;
export type Errors = Record<string, string[]>;

export class Collector {
  errors: Errors = {};
  add(key: string, message: string): void {
    (this.errors[key] ??= []).push(message);
  }
  get failed(): boolean {
    return Object.keys(this.errors).length > 0;
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Python `str.title()` (Ninja calls a callable attribute: `{"article": "x"}` reads `"x".title()` as the title) */
const pyTitle = (s: string): string => s.replace(/\p{L}+/gu, (w) => (w[0] as string).toUpperCase() + w.slice(1).toLowerCase());

/**
 * A Ninja Schema reads anything that is not an object through attributes. A JSON value that is not an object has
 * none, except that a string has the method `title`.
 */
export function read(obj: unknown, key: string): Value {
  if (isObject(obj)) return Object.hasOwn(obj, key) ? obj[key] : MISSING;
  if (typeof obj === 'string' && key === 'title') return pyTitle(obj);
  return MISSING;
}

export interface StrOptions {
  /** "can't be blank" in a `mode="before"` validator: checked before the type */
  blankBefore?: boolean;
  /** "can't be blank" in an after validator: checked after the type and the length */
  blankAfter?: boolean;
  max?: number;
  email?: boolean;
  nullable?: boolean;
}

const TYPE_STR = 'Input should be a valid string';

export function str(c: Collector, name: string, v: Value, o: StrOptions = {}): string | null | undefined {
  if (v === MISSING) {
    c.add(name, 'Field required');
    return undefined;
  }
  if (o.nullable && v === null) return null;
  if (o.blankBefore && v === '') {
    c.add(name, "can't be blank");
    return undefined;
  }
  if (typeof v !== 'string') {
    c.add(name, TYPE_STR);
    return undefined;
  }
  if (o.max !== undefined && [...v].length > o.max) {
    c.add(name, `String should have at most ${o.max} character${o.max === 1 ? '' : 's'}`);
    return undefined;
  }
  if (o.blankAfter && v === '') {
    c.add(name, "can't be blank");
    return undefined;
  }
  if (o.email) {
    const e = validEmail(v);
    if (e === null) {
      c.add(name, 'is invalid');
      return undefined;
    }
    return e;
  }
  return v;
}

/** `list[str]` with a default: a bad item is reported under its index, anything else that is not a list under the field */
export function strList(c: Collector, name: string, v: Value): string[] | undefined {
  if (!Array.isArray(v)) {
    c.add(name, 'Input should be a valid list');
    return undefined;
  }
  let bad = false;
  v.forEach((item, i) => {
    if (typeof item !== 'string') {
      c.add(String(i), TYPE_STR);
      bad = true;
    }
  });
  return bad ? undefined : (v as string[]);
}

/**
 * `Annotated[str | None | _Empty, AfterValidator(none_to_blank)] = EMPTY`: absent or an object means "not given"
 * (MISSING), null means "", a string is itself, anything else fails with the two union member names as keys.
 */
export function strOrEmpty(c: Collector, _name: string, v: Value): string | typeof MISSING | undefined {
  if (v === MISSING || isObject(v)) return MISSING;
  if (v === null) return '';
  if (typeof v === 'string') return v;
  c.add('str', TYPE_STR);
  c.add('_Empty', 'Input should be a valid dictionary or instance of _Empty');
  return undefined;
}

const INT = /^\s*[+-]?\d+\s*$/;
/** `limit: int = 20` read from a query string: pydantic lax int parsing of a string */
export function intParam(c: Collector, name: string, raw: string | undefined, dflt?: number): number | undefined {
  if (raw === undefined) return dflt;
  if (!INT.test(raw)) {
    c.add(name, 'Input should be a valid integer, unable to parse string as an integer');
    return undefined;
  }
  return Number(raw);
}

/**
 * Ninja reads `request.body` as JSON whatever the content type. No body: 422 on `data`; not JSON: 400.
 */
export function jsonBody(raw: Buffer | undefined): unknown {
  if (raw === undefined || raw.length === 0) throw new Reply(422, { errors: { data: ['Field required'] } });
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw));
  } catch {
    throw new Reply(400, { detail: 'Cannot parse request body' });
  }
}

export const unprocessable = (c: Collector): Reply => new Reply(422, { errors: c.errors });

/** The input schemas of the API. Each returns the parsed value or throws the 422. */
export interface Registration {
  email: string;
  password: string;
  username: string;
}
export function parseRegistration(body: unknown): Registration {
  const c = new Collector();
  const u = read(body, 'user');
  let out: Registration | undefined;
  if (u === MISSING) c.add('user', 'Field required');
  else {
    const email = str(c, 'email', read(u, 'email'), { blankBefore: true, email: true });
    const password = str(c, 'password', read(u, 'password'), { blankBefore: true, max: 128 });
    const username = str(c, 'username', read(u, 'username'), { blankBefore: true, max: 60 });
    if (!c.failed) out = { email: email as string, password: password as string, username: username as string };
  }
  if (!out) throw unprocessable(c);
  return out;
}

export interface Login {
  email: string;
  password: string;
}
export function parseLogin(body: unknown): Login {
  const c = new Collector();
  const u = read(body, 'user');
  let out: Login | undefined;
  if (u === MISSING) c.add('user', 'Field required');
  else {
    const email = str(c, 'email', read(u, 'email'), { blankAfter: true, email: true });
    const password = str(c, 'password', read(u, 'password'), { blankAfter: true, max: 128 });
    if (!c.failed) out = { email: email as string, password: password as string };
  }
  if (!out) throw unprocessable(c);
  return out;
}

export interface UserUpdate {
  email?: string;
  bio?: string;
  image?: string;
  username?: string;
  password?: string;
}
export function parseUserUpdate(body: unknown): UserUpdate {
  const c = new Collector();
  const u = read(body, 'user');
  const out: UserUpdate = {};
  if (u === MISSING) c.add('user', 'Field required');
  else {
    for (const key of ['email', 'bio', 'image', 'username', 'password'] as const) {
      const v = strOrEmpty(c, key, read(u, key));
      if (v === MISSING || v === undefined) continue;
      if (key !== 'bio' && key !== 'image' && v === '') c.add(key, "can't be blank");
      else if (key === 'email') {
        const e = validEmail(v);
        if (e === null) c.add(key, 'is invalid');
        else out.email = e;
      } else if (key === 'password' && v !== '' && [...v].length < 8) c.add(key, 'must be at least 8 characters long');
      else out[key] = v;
    }
  }
  if (c.failed) throw unprocessable(c);
  return out;
}

export interface ArticleCreate {
  title: string;
  summary: string;
  content: string;
  tags?: string[];
}
export function parseArticleCreate(body: unknown): ArticleCreate {
  const c = new Collector();
  const a = read(body, 'article');
  let out: ArticleCreate | undefined;
  if (a === MISSING) c.add('article', 'Field required');
  else {
    const title = str(c, 'title', read(a, 'title'), { blankAfter: true });
    const summary = str(c, 'description', read(a, 'description'), { blankAfter: true });
    const content = str(c, 'body', read(a, 'body'), { blankAfter: true });
    const tagsRaw = read(a, 'tagList');
    const tags = tagsRaw === MISSING ? undefined : strList(c, 'tagList', tagsRaw);
    if (!c.failed) out = { title: title as string, summary: summary as string, content: content as string, tags };
  }
  if (!out) throw unprocessable(c);
  return out;
}

/** `null` is a value here (the update then fails in the database, as in OLD); a key that is absent was not given */
export interface ArticleUpdate {
  title?: string | null;
  summary?: string | null;
  content?: string | null;
  tags?: string[];
}
export function parseArticleUpdate(body: unknown): ArticleUpdate {
  const c = new Collector();
  const a = read(body, 'article');
  const out: ArticleUpdate = {};
  if (a === MISSING) c.add('article', 'Field required');
  else {
    const opt = { nullable: true, blankAfter: true } as const;
    for (const [key, alias, attr] of [
      ['title', 'title', 'title'],
      ['description', 'description', 'summary'],
      ['body', 'body', 'content'],
    ] as const) {
      const raw = read(a, alias);
      if (raw === MISSING) continue;
      const v = str(c, key, raw, opt);
      if (v !== undefined) out[attr] = v;
    }
    const tagsRaw = read(a, 'tagList');
    if (tagsRaw !== MISSING) {
      const tags = strList(c, 'tagList', tagsRaw);
      if (tags) out.tags = tags;
    }
  }
  if (c.failed) throw unprocessable(c);
  return out;
}

export function parseComment(body: unknown): string {
  const c = new Collector();
  const cm = read(body, 'comment');
  let out: string | undefined;
  if (cm === MISSING) c.add('comment', 'Field required');
  else {
    const b = str(c, 'body', read(cm, 'body'), { blankAfter: true });
    if (!c.failed) out = b as string;
  }
  if (out === undefined) throw unprocessable(c);
  return out;
}
