import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { hkdf } from '@panva/hkdf';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { EncryptJWT, jwtDecrypt } from 'jose';

/**
 * NextAuth v4 session compatibility. The Next.js app uses `session: { strategy: 'jwt' }`: the session is a JWE
 * (alg dir, enc A256GCM) in the cookie `next-auth.session-token`, keyed by HKDF(NEXTAUTH_SECRET). Doing the same
 * here means a cookie issued by the old app is accepted by this server and the other way round, so a cutover
 * does not log anybody out. Mirrors node_modules/next-auth/jwt/index.js of next-auth 4.24.
 */
const SECRET = process.env.NEXTAUTH_SECRET ?? '';
const SECURE = (process.env.NEXTAUTH_URL ?? '').startsWith('https://');
const MAX_AGE = 30 * 24 * 60 * 60;
export const SESSION_COOKIE = `${SECURE ? '__Secure-' : ''}next-auth.session-token`;
export const CSRF_COOKIE = `${SECURE ? '__Host-' : ''}next-auth.csrf-token`;
export const CALLBACK_COOKIE = `${SECURE ? '__Secure-' : ''}next-auth.callback-url`;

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

export function readCookie(req: FastifyRequest, name: string): string | undefined {
  for (const part of (req.headers.cookie ?? '').split(/;\s*/)) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i) === name) return decodeURIComponent(part.slice(i + 1));
  }
  return undefined;
}

/** NextAuth also chunks big cookies (`.0`, `.1`); a credentials session is a few hundred bytes, so one cookie. */
export async function sessionFromRequest(req: FastifyRequest): Promise<SessionToken | null> {
  const raw = readCookie(req, SESSION_COOKIE);
  return raw ? decodeSession(raw) : null;
}

export function setSessionCookie(reply: FastifyReply, value: string): void {
  reply.header(
    'set-cookie',
    `${SESSION_COOKIE}=${value}; Path=/; Expires=${new Date(Date.now() + MAX_AGE * 1000).toUTCString()}; HttpOnly; SameSite=Lax${SECURE ? '; Secure' : ''}`,
  );
}

export function clearSessionCookie(reply: FastifyReply): void {
  reply.header('set-cookie', `${SESSION_COOKIE}=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax${SECURE ? '; Secure' : ''}`);
}

// CSRF double submit, as in next-auth/core/lib/csrf-token.js: cookie = `${token}|${sha256(token + secret)}`.
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

export function newCsrf(): { token: string; cookie: string } {
  const token = randomBytes(32).toString('hex');
  return { token, cookie: `${token}|${sha(`${token}${SECRET}`)}` };
}

export function checkCsrf(req: FastifyRequest, bodyToken: unknown): { valid: boolean; token?: string } {
  const raw = readCookie(req, CSRF_COOKIE);
  if (!raw) return { valid: false };
  const [token, hash] = raw.split('|');
  if (hash === sha(`${token}${SECRET}`)) return { valid: bodyToken === token, token };
  return { valid: false };
}

export function setCsrfCookie(reply: FastifyReply, cookie: string): void {
  reply.header('set-cookie', `${CSRF_COOKIE}=${encodeURIComponent(cookie)}; Path=/; HttpOnly; SameSite=Lax${SECURE ? '; Secure' : ''}`);
}

export function setCallbackCookie(reply: FastifyReply, url: string): void {
  reply.header('set-cookie', `${CALLBACK_COOKIE}=${encodeURIComponent(url)}; Path=/; HttpOnly; SameSite=Lax${SECURE ? '; Secure' : ''}`);
}
