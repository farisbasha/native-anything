import { pbkdf2, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const pbkdf2p = promisify(pbkdf2);
const ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const ALGORITHM = 'pbkdf2_sha256';

/** Django `make_password`: `pbkdf2_sha256$<iterations>$<22 character salt>$<base64 sha256>`. */
export async function makePassword(password: string, iterations: number): Promise<string> {
  let salt = '';
  for (let i = 0; i < 22; i++) salt += ALPHABET[randomInt(ALPHABET.length)];
  const hash = await pbkdf2p(password, salt, iterations, 32, 'sha256');
  return `${ALGORITHM}$${iterations}$${salt}$${hash.toString('base64')}`;
}

/** Django `check_password`: the iteration count is read from the stored hash. Anything unknown never matches. */
export async function checkPassword(password: string, encoded: string): Promise<boolean> {
  const parts = encoded.split('$');
  if (parts.length !== 4 || parts[0] !== ALGORITHM || !/^\d+$/.test(parts[1] ?? '')) return false;
  const iterations = Number(parts[1]);
  if (!(iterations > 0)) return false;
  const expected = Buffer.from(parts[3] ?? '', 'base64');
  if (expected.length !== 32) return false;
  const hash = await pbkdf2p(password, parts[2] ?? '', iterations, 32, 'sha256');
  return timingSafeEqual(hash, expected);
}

/** jwt-ninja session id: `secrets.token_urlsafe(32)` (43 characters). */
export const newSessionId = (): string => randomBytes(32).toString('base64url');
