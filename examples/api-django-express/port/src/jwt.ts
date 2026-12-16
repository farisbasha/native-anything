import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * jwt-ninja tokens: PyJWT HS256 over `{"type","exp","user_id","session_id"}` (compact JSON, that key order), signed
 * with the Django SECRET_KEY. A token made here is byte-identical to PyJWT's, and one made by Django verifies here.
 */
export interface Payload {
  type: 'access' | 'refresh';
  exp: number;
  user_id: number;
  session_id: string;
}
export type Failure = 'invalid_token' | 'expired_token' | 'invalid_payload_format';

const HEADER = Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url');
const sign = (data: string, secret: string) => createHmac('sha256', secret).update(data).digest();

export function issue(payload: Payload, secret: string): string {
  const body = Buffer.from(
    JSON.stringify({ type: payload.type, exp: payload.exp, user_id: payload.user_id, session_id: payload.session_id }),
  ).toString('base64url');
  return `${HEADER}.${body}.${sign(`${HEADER}.${body}`, secret).toString('base64url')}`;
}

const B64URL = /^[A-Za-z0-9_-]*$/;
const asObject = (s: string): Record<string, unknown> | null => {
  try {
    const v: unknown = JSON.parse(s);
    return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
};

/** PyJWT decode (algorithms=["HS256"], require exp) followed by the pydantic `JWTPayload` check. */
export function verify(token: string, secret: string, nowSec = Math.floor(Date.now() / 1000)): Payload | Failure {
  const parts = token.split('.');
  if (parts.length !== 3 || !parts.every((p) => B64URL.test(p) && p.length % 4 !== 1)) return 'invalid_token';
  const [h, p, s] = parts as [string, string, string];
  const header = asObject(Buffer.from(h, 'base64url').toString('utf8'));
  if (header === null || header.alg !== 'HS256') return 'invalid_token';
  const given = Buffer.from(s, 'base64url');
  const expected = sign(`${h}.${p}`, secret);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return 'invalid_token';
  const claims = asObject(Buffer.from(p, 'base64url').toString('utf8'));
  if (claims === null) return 'invalid_token';
  const { exp } = claims;
  if (exp === undefined || typeof exp !== 'number') return 'invalid_token';
  if (exp <= nowSec) return 'expired_token';
  const { type, user_id, session_id, jti } = claims;
  const userId = typeof user_id === 'number' && Number.isInteger(user_id) ? user_id : typeof user_id === 'string' && /^\s*[+-]?\d+\s*$/.test(user_id) ? Number(user_id) : null;
  if ((type !== 'access' && type !== 'refresh') || !Number.isInteger(exp) || userId === null || typeof session_id !== 'string') return 'invalid_payload_format';
  if (jti !== undefined && jti !== null && typeof jti !== 'string') return 'invalid_payload_format';
  return { type, exp, user_id: userId, session_id };
}
