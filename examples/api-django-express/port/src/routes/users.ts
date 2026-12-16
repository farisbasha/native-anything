import { createToken } from '../auth.js';
import { forbidden, notFound } from '../errors.js';
import type { UserRow } from '../models.js';
import { checkPassword, makePassword } from '../password.js';
import { profileOut, userOut } from '../resources.js';
import { jsonBody, parseLogin, parseRegistration, parseUserUpdate } from '../validation.js';
import type { Route } from './registry.js';

/** Django `IntegrityError`: any SQLSTATE of class 23 */
export const isIntegrity = (err: unknown): boolean => String((err as { code?: string })?.code ?? '').startsWith('23');

/** `clean_integrity_error`: the column named in the PostgreSQL `Key (col)=(...)` detail of a unique violation */
export function uniqueField(err: unknown): string | null {
  const e = err as { code?: string; detail?: string };
  if (e?.code !== '23505') return null;
  return /^Key \(([^)]*)\)=/.exec(e.detail ?? '')?.[1] ?? null;
}

const findProfile = async (db: import('knex').Knex, username: string) => {
  const u = (await db<UserRow>('accounts_user').where('username', username).first()) as UserRow | undefined;
  if (!u) throw notFound('profile');
  return u;
};
const isFollower = async (db: import('knex').Knex, profileId: number, userId: number | undefined): Promise<boolean> =>
  userId !== undefined && !!(await db('accounts_user_followers').where({ from_user_id: profileId, to_user_id: userId }).first('id'));

export const usersRoutes: Route[] = [
  {
    method: 'POST',
    path: '/users',
    auth: 'none',
    async handler({ req, deps }) {
      const data = parseRegistration(jsonBody(req.body as Buffer | undefined));
      const password = await makePassword(data.password, deps.pbkdf2Iterations);
      let user: UserRow;
      try {
        [user] = (await deps.db('accounts_user')
          .insert({
            password,
            last_login: null,
            is_superuser: false,
            is_staff: false,
            is_active: true,
            date_joined: deps.db.raw('clock_timestamp()'),
            email: data.email,
            username: data.username,
            bio: '',
            image: null,
          })
          .returning('*')) as UserRow[];
      } catch (err) {
        if (!isIntegrity(err)) throw err;
        return { status: 409, body: { errors: { [uniqueField(err) ?? 'unknown']: ['has already been taken'] } } };
      }
      return { status: 201, body: { user: userOut(user, await createToken(deps, user)) } };
    },
  },
  {
    method: 'POST',
    path: '/users/login',
    auth: 'none',
    async handler({ req, deps }) {
      const data = parseLogin(jsonBody(req.body as Buffer | undefined));
      const user = (await deps.db<UserRow>('accounts_user').where('email', data.email).first()) as UserRow | undefined;
      if (!user || !user.is_active || !(await checkPassword(data.password, user.password)))
        return { status: 401, body: { errors: { credentials: ['invalid'] } } };
      return { status: 200, body: { user: userOut(user, await createToken(deps, user)) } };
    },
  },
  {
    method: 'GET',
    path: '/user',
    auth: 'required',
    async handler({ user, deps }) {
      return { status: 200, body: { user: userOut(user!, await createToken(deps, user!)) } };
    },
  },
  {
    method: 'PUT',
    path: '/user',
    auth: 'required',
    async handler({ req, user, deps }) {
      const data = parseUserUpdate(jsonBody(req.body as Buffer | undefined));
      const changes: Record<string, string> = {};
      for (const k of ['email', 'bio', 'image', 'username'] as const) if (data[k] !== undefined) changes[k] = data[k];
      if (data.password !== undefined) changes.password = await makePassword(data.password, deps.pbkdf2Iterations);
      // a taken email or username, or a value the column cannot hold, fails here: an unhandled error (500) in OLD
      const saved =
        Object.keys(changes).length === 0
          ? user!
          : (((await deps.db('accounts_user').where('id', user!.id).update(changes).returning('*')) as UserRow[])[0] as UserRow);
      return { status: 200, body: { user: userOut(saved, await createToken(deps, saved)) } };
    },
  },
  {
    method: 'GET',
    path: '/profiles/:username',
    auth: 'optional',
    async handler({ req, user, deps }) {
      const profile = await findProfile(deps.db, req.params.username as string);
      return { status: 200, body: { profile: profileOut(profile, await isFollower(deps.db, profile.id, user?.id)) } };
    },
  },
  {
    method: 'POST',
    path: '/profiles/:username/follow',
    auth: 'required',
    async handler({ req, user, deps }) {
      const profile = await findProfile(deps.db, req.params.username as string);
      if (profile.id === user!.id) throw forbidden('profile');
      if (await isFollower(deps.db, profile.id, user!.id)) return { status: 409, body: null };
      // the followed user declares the relation: `profile.followers.add(request.user)`
      await deps.db('accounts_user_followers').insert({ from_user_id: profile.id, to_user_id: user!.id });
      await deps.events.authorFollowed(profile, user!);
      return { status: 200, body: { profile: profileOut(profile, true) } };
    },
  },
  {
    method: 'DELETE',
    path: '/profiles/:username/follow',
    auth: 'required',
    async handler({ req, user, deps }) {
      const profile = await findProfile(deps.db, req.params.username as string);
      if (profile.id === user!.id) throw forbidden('profile');
      if (!(await isFollower(deps.db, profile.id, user!.id))) return { status: 409, body: null };
      await deps.db('accounts_user_followers').where({ from_user_id: profile.id, to_user_id: user!.id }).delete();
      return { status: 200, body: { profile: profileOut(profile, false) } };
    },
  },
];

