import type { Request } from 'express';
import type { Knex } from 'knex';
import type { Events } from '../events.js';
import type { UserRow } from '../models.js';

export interface Deps {
  db: Knex;
  secret: string;
  events: Events;
  pbkdf2Iterations: number;
  accessSeconds: number;
  sessionSeconds: number;
}

/** What a handler gets. `user` is null on a public route and for an anonymous caller on an `optional` one. */
export interface Ctx {
  req: Request;
  user: UserRow | null;
  deps: Deps;
}

/** `status` and `body` are printed as JSON; `empty` is Django's `HttpResponse(status=204)` */
export interface Result {
  status: number;
  body?: unknown;
  empty?: boolean;
}

/**
 * `required`: `auth=TokenAuth()`. `optional`: `auth=TokenAuth(pass_even=True)`: any failure means anonymous.
 * `none`: no `auth=`, the route never reads the `Authorization` header.
 */
export type AuthMode = 'required' | 'optional' | 'none';

export interface Route {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  /** Ninja path relative to `/api`, `{name}` style turned into `:name` */
  path: string;
  auth: AuthMode;
  handler(ctx: Ctx): Promise<Result>;
}
