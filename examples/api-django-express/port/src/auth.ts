import type { Request } from 'express';
import { unauthorized, htmlServerError } from './errors.js';
import { issue, verify } from './jwt.js';
import type { UserRow } from './models.js';
import { newSessionId } from './password.js';
import type { AuthMode, Deps } from './routes/registry.js';

/** jwt_ninja `APIError`: no exception handler covers it, so Django answers its HTML 500 page. */
class ApiError extends Error {}

async function authenticateToken(token: string, deps: Deps): Promise<UserRow> {
  const payload = verify(token, deps.secret);
  if (typeof payload === 'string') throw new ApiError(payload);
  const session = (await deps.db('jwt_ninja_session')
    .where('id', payload.session_id)
    .first(deps.db.raw('(expired_at is not null and expired_at < now()) as expired'))) as { expired: boolean } | undefined;
  if (!session) throw new ApiError('session_not_found');
  if (session.expired) throw new ApiError('session_expired');
  if (payload.user_id > Number.MAX_SAFE_INTEGER) throw new ApiError('invalid_user');
  const user = (await deps.db<UserRow>('accounts_user').where({ id: payload.user_id, is_active: true }).first()) as UserRow | undefined;
  if (!user) throw new ApiError('invalid_user');
  return user;
}

/**
 * `TokenAuth.__call__`: `Token <t>` or `Bearer <t>` (case-sensitive), nothing else. Returns the user, null for an
 * anonymous caller on an optional route; throws the 401 when a required route gets no usable header.
 */
export async function tokenAuth(req: Request, mode: AuthMode, deps: Deps): Promise<UserRow | null> {
  if (mode === 'none') return null;
  const header = req.headers.authorization;
  let token: string | null = null;
  if (header) {
    if (header.startsWith('Token ')) token = header.slice(6);
    else if (header.startsWith('Bearer ')) token = header.slice(7);
  }
  if (token === null) {
    if (mode === 'optional') return null;
    throw unauthorized();
  }
  try {
    return await authenticateToken(token, deps);
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    if (mode === 'optional') return null;
    throw htmlServerError();
  }
}

/** `create_jwt_token`: a `jwt_ninja_session` row per token, then the PyJWT access token. */
export async function createToken(deps: Deps, user: UserRow): Promise<string> {
  const id = newSessionId();
  const now = Date.now();
  await deps.db('jwt_ninja_session').insert({
    id,
    created_at: new Date(now),
    updated_at: new Date(now),
    expired_at: new Date(now + deps.sessionSeconds * 1000),
    ip_address: '127.0.0.1',
    data: '{}',
    user_id: user.id,
    user_agent: '',
  });
  return issue(
    { type: 'access', exp: Math.floor(now / 1000) + deps.accessSeconds, user_id: user.id, session_id: id },
    deps.secret,
  );
}
