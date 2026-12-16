import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Laravel's hand-rolled token (app/Jwt/*): `base64(header).base64(payload).base64(hex hmac-sha256)` with
 * standard base64 (padded), signed with the raw APP_KEY string. Same format here, so tokens issued by the
 * Laravel app stay valid after the cutover when JWT_SECRET is set to the same key.
 */
const b64 = (s: string) => Buffer.from(s).toString('base64');
const HEADER = JSON.stringify({ alg: 'HS256', typ: 'JWT' });

const hex = (data: string, secret: string) => createHmac('sha256', secret).update(data).digest('hex');

export function issue(userId: number, secret: string, expiresInSeconds: number, nowSec = Math.floor(Date.now() / 1000)): string {
  const data = `${b64(HEADER)}.${b64(JSON.stringify({ sub: userId, iat: nowSec, exp: nowSec + expiresInSeconds }))}`;
  return `${data}.${b64(hex(data, secret))}`;
}

export interface Claims {
  sub: number;
  exp: number;
}

const STRICT_B64 = /^[A-Za-z0-9+/]*={0,2}$/;
function decode(part: string): string | null {
  if (!STRICT_B64.test(part) || part.length % 4 === 1) return null;
  return Buffer.from(part, 'base64').toString('utf8');
}

/** Returns the claims of a valid, unexpired token, or null. The caller still checks that the user exists. */
export function verify(token: string, secret: string, nowSec = Math.floor(Date.now() / 1000)): Claims | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [h, p, s] = parts.map(decode);
  if (h === null || p === null || s === null) return null;
  let header: Record<string, unknown>;
  let claims: Record<string, unknown>;
  try {
    header = JSON.parse(h);
    claims = JSON.parse(p);
  } catch {
    return null;
  }
  const expected = Buffer.from(hex(`${parts[0]}.${parts[1]}`, secret));
  const given = Buffer.from(s);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  if (header.alg !== 'HS256' || header.typ !== 'JWT') return null;
  const exp = Number(claims.exp ?? 0);
  if (!exp || exp < nowSec) return null;
  return { sub: Number(claims.sub), exp };
}
