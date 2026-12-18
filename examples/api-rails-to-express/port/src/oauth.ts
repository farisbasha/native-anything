/**
 * POST /oauth/token: Doorkeeper (password, client_credentials, refresh_token grants) with the original's settings:
 * tokens last one day, refresh tokens on, scope "all", and Devise (bcrypt, pepper, lockable, confirmable, trackable)
 * checking the user's password.
 */
import { randomBytes } from 'node:crypto';
import { answeredBy, sessionCookie } from './http/frame.js';
import bcrypt from 'bcryptjs';
import type { Request, Response } from 'express';
import { config } from './config.js';
import { db, nowSql, type Row } from './db.js';
import type { Params } from './http/params.js';

const REALM = 'Homeland';

const DESCRIPTIONS = {
  invalid_request: (detail: string) => `Missing required parameter: ${detail}.`,
  invalid_client: 'Client authentication failed due to unknown client, no client authentication included, or unsupported authentication method.',
  invalid_grant: 'The provided authorization grant is invalid, expired, revoked, does not match the redirection URI used in the authorization request, or was issued to another client.',
  unsupported_grant_type: 'The authorization grant type is not supported by the authorization server.',
} as const;

/**
 * Doorkeeper::OAuth::ErrorResponse: `Cache-Control: no-store` and `WWW-Authenticate`. `rendered` is false for the errors
 * raised before a grant strategy exists (`handle_token_exception` writes `response_body`, no `Vary: Accept`).
 */
function oauthError(res: Response, status: number, error: keyof typeof DESCRIPTIONS, description: string, rendered = true) {
  answeredBy(res, rendered ? 'rendered' : 'head');
  res.status(status);
  res.setHeader('Cache-Control', 'no-store');
  res.set('WWW-Authenticate', `Bearer realm="${REALM}", error="${error}", error_description="${description}"`);
  res.json({ error, error_description: description });
}

const newToken = () => randomBytes(32).toString('base64url');

/** Doorkeeper::OAuth::Client.authenticate: client_id and client_secret in the parameters, or HTTP Basic. */
async function authenticateClient(req: Request, params: Params): Promise<Row | null> {
  let id = params.client_id;
  let secret = params.client_secret;
  const h = req.headers.authorization;
  if (typeof h === 'string' && /^Basic /i.test(h)) {
    const [u, ...rest] = Buffer.from(h.slice(6), 'base64').toString('utf8').split(':');
    id = u;
    secret = rest.join(':');
  }
  if (typeof id !== 'string' || id === '') return null;
  const app = (await db.query('select * from oauth_applications where uid = $1', [id]))[0];
  if (!app) return null;
  if (app.confidential && (typeof secret !== 'string' || secret !== app.secret)) return null;
  return app;
}

/** custom_access_token_expires_in: by application level */
const expiresIn = (app: Row): number => ({ 1: 7, 2: 14, 3: 30 } as Record<number, number>)[app.level] * 86400 || 86400;

/** `resource_owner_from_credentials` with Devise: login (login or e-mail, any case), password, lockable, confirmable. */
async function authenticateUser(params: Params): Promise<Row | null> {
  const login = typeof params.username === 'string' ? params.username.trim() : '';
  const password = typeof params.password === 'string' ? params.password : '';
  if (login === '' || password === '') return null; // Devise: the strategy is not valid without both
  const user = (await db.query('select * from users where (lower(login) = $1 or lower(email) = $1) and state != -1 order by id limit 1', [login.toLowerCase()]))[0];
  if (!user) return null;
  const ok = await bcrypt.compare(`${password}${config.devisePepper}`, String(user.encrypted_password));
  const locked = user.locked_at !== null;
  if (!ok) {
    // Devise::Models::Lockable#valid_for_authentication?: count the failure, lock at the maximum (the unlock mail is not sent here)
    const attempts = Number(user.failed_attempts ?? 0) + 1;
    if (attempts >= config.maximumAttempts) await db.query('update users set failed_attempts = $1, locked_at = $2, unlock_token = $3, updated_at = $2 where id = $4', [attempts, nowSql(), randomBytes(16).toString('base64url'), user.id]);
    else await db.query('update users set failed_attempts = $1, updated_at = $2 where id = $3', [attempts, nowSql(), user.id]);
    return null;
  }
  if (locked) return null;
  if (user.confirmed_at === null) return null; // Devise::Models::Confirmable: not active until confirmed
  const t = nowSql();
  // Lockable resets the count; Trackable counts the sign in. One UPDATE each in the original, the same final row.
  await db.query('update users set failed_attempts = 0, sign_in_count = coalesce(sign_in_count, 0) + 1, last_sign_in_at = coalesce(current_sign_in_at, $1), current_sign_in_at = $1, updated_at = $1 where id = $2', [t, user.id]);
  return user;
}

export async function tokenEndpoint(req: Request, res: Response, params: Params): Promise<void> {
  const grant = params.grant_type;
  if (grant === undefined || grant === null || grant === '') return oauthError(res, 400, 'invalid_request', DESCRIPTIONS.invalid_request('grant_type'), false);
  if (!['password', 'client_credentials', 'refresh_token', 'authorization_code'].includes(String(grant))) {
    // Doorkeeper checks the client first for the grants it knows; an unknown grant type is rejected before that.
    return oauthError(res, 400, 'unsupported_grant_type', DESCRIPTIONS.unsupported_grant_type, false);
  }
  // Doorkeeper builds the password request, and so runs Devise on the credentials, before it validates the client:
  // a right password with a wrong client secret still counts as a sign in, and a wrong password as a failed attempt.
  // resource_owner_from_credentials runs `warden.logout(:user)` first: the session cookie is written back
  if (grant === 'password') sessionCookie(res);
  const user = grant === 'password' ? await authenticateUser(params) : null;
  const app = await authenticateClient(req, params);
  if (!app) return oauthError(res, 401, 'invalid_client', DESCRIPTIONS.invalid_client);

  const now = nowSql();
  let owner: number | null = null;
  let refresh: string | null = null;
  if (grant === 'password') {
    if (!user) return oauthError(res, 400, 'invalid_grant', DESCRIPTIONS.invalid_grant);
    owner = user.id;
    refresh = newToken();
  } else if (grant === 'refresh_token') {
    const rt = typeof params.refresh_token === 'string' ? params.refresh_token : '';
    const old = rt ? (await db.query('select * from oauth_access_tokens where refresh_token = $1', [rt]))[0] : null;
    if (!old || old.revoked_at !== null || old.application_id !== app.id) return oauthError(res, 400, 'invalid_grant', DESCRIPTIONS.invalid_grant);
    await db.query('update oauth_access_tokens set revoked_at = $1 where id = $2', [now, old.id]);
    owner = old.resource_owner_id;
    refresh = newToken();
  } else if (grant === 'authorization_code') {
    return oauthError(res, 400, 'invalid_grant', DESCRIPTIONS.invalid_grant); // no authorization codes exist to redeem
  }
  const token = newToken();
  const ttl = expiresIn(app);
  const row = (await db.query('insert into oauth_access_tokens (resource_owner_id, application_id, token, refresh_token, expires_in, created_at, scopes) values ($1,$2,$3,$4,$5,$6,$7) returning created_at', [owner, app.id, token, refresh, ttl, now, 'all']))[0];
  const body: Record<string, unknown> = { access_token: token, token_type: 'Bearer', expires_in: ttl };
  if (refresh) body.refresh_token = refresh;
  body.scope = 'all';
  body.created_at = Math.floor(Date.parse(String(row.created_at).replace(' ', 'T') + 'Z') / 1000);
  answeredBy(res, 'rendered');
  res.set('Pragma', 'no-cache');
  res.set('Cache-Control', 'no-store');
  res.json(body);
}
