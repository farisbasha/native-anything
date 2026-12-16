import type { Request } from 'express';
import type { Knex } from 'knex';
import { verify } from '../jwt.js';
import { type UserRow } from '../models.js';
import { unauthenticated } from './errors.js';

declare module 'express-serve-static-core' {
  interface Request {
    /** Resolved lazily by `currentUser`; `null` = looked up, nobody. */
    authUser?: UserRow | null;
  }
}

/**
 * Laravel JwtGuard: token from `Authorization: Token <t>`, else `?token=`, else input `token`.
 * The user must still exist. Used by `auth:api` routes and, optionally, by public routes.
 */
export async function currentUser(req: Request, db: Knex, secret: string): Promise<UserRow | null> {
  if (req.authUser !== undefined) return req.authUser;
  const header = req.header('authorization') ?? '';
  let token: unknown = header.startsWith('Token ') ? header.slice(6) : null;
  if (!token) token = (req.query as Record<string, unknown>).token;
  if (!token) token = req.input?.token;
  let user: UserRow | null = null;
  if (token && typeof token === 'string') {
    const claims = verify(token, secret);
    if (claims && Number.isFinite(claims.sub)) user = (await db<UserRow>('users').where('id', claims.sub).first()) ?? null;
  }
  return (req.authUser = user);
}

/** Laravel `auth:api`: 401 JSON when there is no valid token. */
export const requireUser = (db: Knex, secret: string) => async (req: Request, _res: unknown, next: (e?: unknown) => void) => {
  if (!(await currentUser(req, db, secret))) return next(unauthenticated());
  next();
};
