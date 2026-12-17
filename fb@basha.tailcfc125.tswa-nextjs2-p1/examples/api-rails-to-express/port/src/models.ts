import { castInt, castString, ServerError } from './rails.js';
import { db, type Db, type Row, nowSql } from './db.js';
import { config } from './config.js';

export type User = Row;
export type Topic = Row;
export type Reply = Row;

export const USER_STATE = { deleted: -1, member: 1, blocked: 2, vip: 3, hr: 4, maintainer: 90, admin: 99 } as const;
export const stateName = (n: number): string => Object.entries(USER_STATE).find(([, v]) => v === n)?.[0] ?? String(n);

export const LOGIN_FORMAT = /^[A-Za-z0-9\-_.]+$/;

export async function findUserById(id: number | null | undefined, tx: Db = db): Promise<User | null> {
  if (id === null || id === undefined) return null;
  return (await tx.query('select * from users where id = $1', [id]))[0] ?? null;
}

/** User.find_by_login: exact login first, then a case-insensitive match; nil unless the slug has the login's characters. */
export async function findUserByLogin(slug: string, tx: Db = db): Promise<User | null> {
  if (!LOGIN_FORMAT.test(slug)) return null;
  const exact = (await tx.query('select * from users where login = $1 limit 1', [slug]))[0];
  if (exact) return exact;
  return (await tx.query('select * from users where lower(login) = $1 limit 1', [slug.toLowerCase()]))[0] ?? null;
}

export const isAdmin = (u: User): boolean => u.state === USER_STATE.admin || config.adminEmails.includes(u.email);

/** User#newbie? with the default settings (newbie_limit_time = 0): never. */
export const isNewbie = (u: User): boolean => {
  if (u.state === USER_STATE.vip || u.state === USER_STATE.hr) return false;
  const t = config.newbieLimitTime;
  if (t === 0) return false;
  return Date.parse(String(u.created_at).replace(' ', 'T') + 'Z') > Date.now() - t * 1000;
};

/** User#level */
export const userLevel = (u: User): string => (isNewbie(u) ? 'newbie' : stateName(u.state));
export const LEVEL_NAMES: Record<string, string> = {
  deleted: 'Deleted',
  newbie: 'Newbi',
  member: 'Member',
  blocked: 'Banned',
  vip: 'VIP',
  hr: 'HR',
  maintainer: 'Maintainer',
  admin: 'Admin',
};

/** `ids.include?` helpers for the block lists (action_store `block` actions). */
export async function actionTargetIds(userId: number, actionType: string, targetType: string, tx: Db = db): Promise<number[]> {
  const rows = await tx.query('select target_id from actions where user_type = $1 and user_id = $2 and action_type = $3 and target_type = $4 order by id', ['User', userId, actionType, targetType]);
  return rows.map((r) => r.target_id);
}

export async function findAction(userId: number, actionType: string, targetType: string, targetId: number, tx: Db = db): Promise<Row | null> {
  return (await tx.query('select * from actions where user_type = $1 and user_id = $2 and action_type = $3 and target_type = $4 and target_id = $5 limit 1', ['User', userId, actionType, targetType, targetId]))[0] ?? null;
}

export { castInt, castString, ServerError, nowSql };
