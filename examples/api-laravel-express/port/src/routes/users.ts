import bcrypt from 'bcryptjs';
import { type RequestHandler, Router } from 'express';
import type { Knex } from 'knex';
import { now } from '../db.js';
import type { Events } from '../events.js';
import { currentUser } from '../http/auth.js';
import { ValidationError, notFound } from '../http/errors.js';
import { wrap } from '../http/input.js';
import type { UserRow } from '../models.js';
import * as resource from '../resources.js';
import { type Rules, passwordMin, regex, unique, validate } from '../validation.js';
import { route } from './registry.js';

export interface Deps {
  db: Knex;
  secret: string;
  jwtExpiration: number;
  bcryptRounds: number;
  events: Events;
}

/** Laravel User::REGEX_USERNAME = /^[\pL\pM\pN._-]+$/u */
export const USERNAME = /^[\p{L}\p{M}\p{N}._-]+$/u;
const trans = {
  invalid: 'The given data was invalid.',
  failed: 'These credentials do not match our records.',
  atLeastOne: 'At least one field must be present.',
};

export async function formRequest(deps: Deps, input: unknown, rules: Rules) {
  const r = await validate(deps.db, input, rules);
  if (Object.keys(r.errors).length) throw new ValidationError(r.errors);
  return r.validated;
}

export function usersRouter(deps: Deps, auth: RequestHandler) {
  const r = Router({ caseSensitive: true });
  const { db } = deps;
  const ctx = async (req: Parameters<RequestHandler>[0]): Promise<resource.Ctx> => ({
    db,
    viewer: await currentUser(req, db, deps.secret),
    secret: deps.secret,
    jwtExpiration: deps.jwtExpiration,
  });

  // AuthController@register (NewUserRequest)
  route(r, 'post', '/users', async (req, res) => {
    const v = await formRequest(deps, wrap(req.input.user), {
      username: ['required', 'string', regex(USERNAME), 'max:255', unique('users', 'username')],
      email: ['required', 'string', 'email', 'max:255', unique('users', 'email')],
      password: ['required', 'string', 'max:255', passwordMin(8)],
    });
    const stamp = now();
    const [row] = await db<UserRow>('users')
      .insert({
        username: v.username as string,
        email: v.email as string,
        password: await bcrypt.hash(v.password as string, deps.bcryptRounds),
        created_at: stamp,
        updated_at: stamp,
      })
      .returning('*');
    res.status(201).json({ user: resource.user(await ctx(req), row as UserRow) });
  });

  // AuthController@login (LoginRequest)
  route(r, 'post', '/users/login', async (req, res) => {
    const v = await formRequest(deps, wrap(req.input.user), {
      email: ['required', 'string', 'email'],
      password: ['required', 'string'],
    });
    const u = await db<UserRow>('users').where('email', v.email as string).first();
    if (!u || !(await bcrypt.compare(v.password as string, u.password.replace(/^\$2y\$/, '$2a$')))) {
      return void res.status(422).json({ message: trans.invalid, errors: { user: [trans.failed] } });
    }
    res.json({ user: resource.user(await ctx(req), u) });
  });

  // UserController@show
  route(r, 'get', '/user', auth, async (req, res) => {
    const c = await ctx(req);
    res.json({ user: resource.user(c, c.viewer as UserRow) });
  });

  // UserController@update (UpdateUserRequest)
  route(r, 'put', '/user', auth, async (req, res) => {
    const me = (await currentUser(req, db, deps.secret)) as UserRow;
    const v = await formRequest(deps, wrap(req.input.user), {
      username: ['sometimes', 'string', 'max:255', regex(USERNAME), unique('users', 'username', me.id)],
      email: ['sometimes', 'string', 'email', 'max:255', unique('users', 'email', me.id)],
      bio: ['sometimes', 'nullable', 'string'],
      image: ['sometimes', 'nullable', 'string', 'url'],
    });
    if (Object.keys(v).length === 0)
      return void res.status(422).json({ message: trans.invalid, errors: { any: [trans.atLeastOne] } });
    const changed = Object.fromEntries(Object.entries(v).filter(([k, val]) => (me as unknown as Record<string, unknown>)[k] !== val));
    let row = me;
    if (Object.keys(changed).length) {
      [row] = (await db<UserRow>('users')
        .where('id', me.id)
        .update({ ...changed, updated_at: now() })
        .returning('*')) as UserRow[];
    }
    res.json({ user: resource.user(await ctx(req), row) });
  });

  // ProfileController@show
  route(r, 'get', '/profiles/:username', async (req, res) => {
    const p = await db<UserRow>('users').where('username', req.params.username).first();
    if (!p) throw notFound();
    res.json({ profile: await resource.profile(await ctx(req), p) });
  });

  // ProfileController@follow: syncWithoutDetaching + AuthorFollowed event when newly attached
  route(r, 'post', '/profiles/:username/follow', auth, async (req, res) => {
    const p = await db<UserRow>('users').where('username', req.params.username).first();
    if (!p) throw notFound();
    const me = (await currentUser(req, db, deps.secret)) as UserRow;
    const inserted = await db('author_follower')
      .insert({ author_id: me.id, follower_id: p.id })
      .onConflict(['author_id', 'follower_id'])
      .ignore()
      .returning('author_id');
    if (inserted.length) await deps.events.authorFollowed(p, me);
    res.json({ profile: await resource.profile(await ctx(req), p) });
  });

  // ProfileController@unfollow
  route(r, 'delete', '/profiles/:username/follow', auth, async (req, res) => {
    const p = await db<UserRow>('users').where('username', req.params.username).first();
    if (!p) throw notFound();
    const me = (await currentUser(req, db, deps.secret)) as UserRow;
    await db('author_follower').where({ author_id: me.id, follower_id: p.id }).delete();
    res.json({ profile: await resource.profile(await ctx(req), p) });
  });

  // TagsController@list
  route(r, 'get', '/tags', async (_req, res) => {
    const tags = await db('tags').select('name').orderBy('id');
    res.json({ tags: tags.map((t) => t.name) });
  });
  return r;
}
