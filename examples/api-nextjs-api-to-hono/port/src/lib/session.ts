import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { hkdf } from '@panva/hkdf';
import type { Context } from 'hono';
import { EncryptJWT, jwtDecrypt } from 'jose';

/**
 * NextAuth v4 session compatibility, same as the Express port (see ../../../api-nextjs-api-to-express/port/src/lib/session.ts):
 * a JWE (alg dir, enc A256GCM) in `next-auth.session-token`, key = HKDF-SHA256 of NEXTAUTH_SECRET.
 * The only change is the glue: Hono hands you a Web `Request`, so cookies are read from `c.req.header('cookie')`
 * and written with `c.header('Set-Cookie', ..., { append: true })`.
 */
const SECRET = process.env.NEXTAUTH_SECRET ?? '';
const SECURE = (process.env.NEXTAUTH_URL ?? '').startsWith('https://');
const MAX_AGE = 30 * 24 * 60 * 60;
export const SESSION_COOKIE = `${SECURE ? '__Secure-' : ''}next-auth.session-token`;
export const CSRF_COOKIE = `${SECURE ? '__Host-' : ''}next-auth.csrf-token`;
export const CALLBACK_COOKIE = `${SECURE ? '__Secure-' : ''}next-auth.callback-url`;
const FLAGS = `Path=/; HttpOnly; SameSite=Lax${SECURE ? '; Secure' : ''}`;

const encKey = () => hkdf('sha256', SECRET, '', 'NextAuth.js Generated Encryption Key', 32);

export interface SessionToken {
  name?: string | null;
  email?: string | null;
  picture?: string | null;
  sub?: string;
}

export async function encodeSession(token: SessionToken): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  return new EncryptJWT(token as Record<string, unknown>)
    .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' })
    .setIssuedAt()
    .setExpirationTime(now + MAX_AGE)
    .setJti(randomUUID())
    .encrypt(await encKey());
}

export async function decodeSession(jwt: string): Promise<SessionToken | null> {
  try {
    const { payload } = await jwtDecrypt(jwt, await encKey(), { clockTolerance: 15 });
    return payload as SessionToken;
  } catch {
    return null;
  }
}

export function readCookie(c: Context, name: string): string | undefined {
  for (const part of (c.req.header('cookie') ?? '').split(/;\s*/)) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i) === name) return decodeURIComponent(part.slice(i + 1));
  }
  return undefined;
}

export async function sessionFromContext(c: Context): Promise<SessionToken | null> {
  const raw = readCookie(c, SESSION_COOKIE);
  return raw ? decodeSession(raw) : null;
}

const append = (c: Context, line: string) => c.header('Set-Cookie', line, { append: true });

export function setSessionCookie(c: Context, value: string): void {
  append(c, `${SESSION_COOKIE}=${value}; Path=/; Expires=${new Date(Date.now() + MAX_AGE * 1000).toUTCString()}; HttpOnly; SameSite=Lax${SECURE ? '; Secure' : ''}`);
}

export function clearSessionCookie(c: Context): void {
  append(c, `${SESSION_COOKIE}=; Max-Age=0; ${FLAGS}`);
}

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

export function newCsrf(): { token: string; cookie: string } {
  const token = randomBytes(32).toString('hex');
  return { token, cookie: `${token}|${sha(`${token}${SECRET}`)}` };
}

export function checkCsrf(c: Context, bodyToken: unknown): { valid: boolean; token?: string } {
  const raw = readCookie(c, CSRF_COOKIE);
  if (!raw) return { valid: false };
  const [token, hash] = raw.split('|');
  if (hash === sha(`${token}${SECRET}`)) return { valid: bodyToken === token, token };
  return { valid: false };
}

export function setCsrfCookie(c: Context, cookie: string): void {
  append(c, `${CSRF_COOKIE}=${encodeURIComponent(cookie)}; ${FLAGS}`);
}

export function setCallbackCookie(c: Context, url: string): void {
  append(c, `${CALLBACK_COOKIE}=${encodeURIComponent(url)}; ${FLAGS}`);
}
