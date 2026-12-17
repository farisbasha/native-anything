import type { Request, Response } from 'express';
import { db, type Row } from '../db.js';
import { findUserById, type User } from '../models.js';
import { AccessDenied, parameterMissing, ParameterMissing, toI } from '../rails.js';
import type { Params } from './params.js';

/** Everything a controller action needs, built once per request. */
export class Ctx {
  private token: Row | null | undefined;
  private user: User | null | undefined;
  private cached: Params | undefined;
  /**
   * `params` is parsed the first time something reads it, as in Rails: a request with a Bearer header and a body that is not
   * JSON still reaches `doorkeeper_authorize!` (a 401) before the parse error (a 400).
   */
  constructor(
    readonly req: Request,
    readonly res: Response,
    private readonly build: () => Params,
  ) {}

  get params(): Params {
    if (!this.cached) this.cached = this.build();
    return this.cached;
  }

  /** Doorkeeper.config.access_token_methods: Bearer header, `access_token` parameter, `bearer_token` parameter. */
  private tokenString(): string | null {
    const h = this.req.headers.authorization;
    if (typeof h === 'string' && /^Bearer /i.test(h)) return h.replace(/^Bearer /i, '');
    for (const k of ['access_token', 'bearer_token']) {
      const v = this.params[k];
      if (typeof v === 'string' && v !== '') return v;
    }
    return null;
  }

  /** `doorkeeper_token`: the stored token whatever its state (an expired or revoked one is still returned). */
  async doorkeeperToken(): Promise<Row | null> {
    if (this.token !== undefined) return this.token;
    const s = this.tokenString();
    this.token = s ? ((await db.query('select * from oauth_access_tokens where token = $1', [s]))[0] ?? null) : null;
    return this.token;
  }

  /** `current_user`: the token's owner, found without checking the token (as the original does outside doorkeeper_authorize!). */
  async currentUser(): Promise<User | null> {
    if (this.user !== undefined) return this.user;
    const t = await this.doorkeeperToken();
    this.user = t ? await findUserById(t.resource_owner_id) : null;
    return this.user;
  }

  /** `doorkeeper_authorize!`: answers 401 with the reason in WWW-Authenticate when the token is missing, expired or revoked. */
  async authorize(): Promise<User> {
    const t = await this.doorkeeperToken();
    let reason: string | null = null;
    if (!t) reason = 'The access token is invalid';
    else if (t.revoked_at) reason = 'The access token was revoked';
    else if (t.expires_in !== null && Date.parse(String(t.created_at).replace(' ', 'T') + 'Z') + Number(t.expires_in) * 1000 <= Date.now()) reason = 'The access token expired';
    else if (!String(t.scopes ?? '').split(' ').includes('all')) reason = 'The access token is invalid';
    if (reason) throw new Unauthorized(reason);
    return (await this.currentUser()) as User;
  }

  /** `requires!` and `optional!` of Api::V3::ApplicationController */
  requires(name: string, opts: { values?: Values } = {}): void {
    if (!(name in this.params)) throw parameterMissing(name);
    this.checkValues(name, opts.values);
  }
  optional(name: string, opts: { default?: unknown; values?: Values } = {}): void {
    if (name in this.params) this.checkValues(name, opts.values);
    // `params[name] ||= default`
    if (this.params[name] === undefined || this.params[name] === null || this.params[name] === false) this.params[name] = opts.default;
  }
  private checkValues(name: string, values?: Values) {
    if (!values || !(name in this.params)) return;
    const v = this.params[name];
    const range = !('length' in values);
    const list: (string | number)[] = range ? Array.from({ length: (values as { to: number; from: number }).to - (values as { from: number }).from + 1 }, (_, i) => (values as { from: number }).from + i) : [...(values as readonly (string | number)[])];
    if (list.some((x) => x === v)) return;
    if (list.some((x) => x === toI(v))) return; // Array and Hash raise NoMethodError here: toI throws a ServerError (500)
    throw new ParameterMissing(`param is missing or the value is empty or invalid: param: ${name} value only allowed in: ${range ? `${(values as { from: number }).from}..${(values as { to: number }).to}` : `[${list.map((x) => JSON.stringify(x)).join(', ')}]`}`);
  }
}

/** `values: 1..150` (a Range) or `values: %w[ios android]` (an Array) */
export type Values = readonly (string | number)[] | { from: number; to: number };

export class Unauthorized extends Error {}

export { AccessDenied };
