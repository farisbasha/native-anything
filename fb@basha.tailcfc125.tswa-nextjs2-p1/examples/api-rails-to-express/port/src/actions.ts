/** The action_store gem: follow, like, favorite and block rows in `actions`, with the counter-cache columns it resets. */
import { db, nowSql, type Db } from './db.js';
import { findAction } from './models.js';

export interface ActionDef {
  type: string;
  target: 'Topic' | 'User' | 'Reply';
  /** column on the target that holds the number of such actions */
  counterCache?: string;
  /** column on the acting user that holds the number of such actions */
  userCounterCache?: string;
}

export const ACTIONS = {
  followTopic: { type: 'follow', target: 'Topic' },
  followUser: { type: 'follow', target: 'User', counterCache: 'followers_count', userCounterCache: 'following_count' },
  likeTopic: { type: 'like', target: 'Topic', counterCache: 'likes_count' },
  likeReply: { type: 'like', target: 'Reply', counterCache: 'likes_count' },
  blockUser: { type: 'block', target: 'User' },
  favoriteTopic: { type: 'favorite', target: 'Topic' },
} as const satisfies Record<string, ActionDef>;

const TABLES = { Topic: 'topics', User: 'users', Reply: 'replies' } as const;

/**
 * `update_attribute(column, value)`: nothing happens when the value is the same, otherwise the column and `updated_at`
 * change. (The original's save callbacks that matter for these tables only re-derive the same values.)
 */
async function updateAttribute(tx: Db, table: string, id: number, column: string, value: number) {
  await tx.query(`update ${table} set ${column} = $1, updated_at = $2 where id = $3 and ${column} is distinct from $1`, [value, nowSql(), id]);
}

/** `reset_counter_cache`: count the actions again and store the number, only when the target (or user) still exists. */
async function resetCounters(tx: Db, def: ActionDef, targetId: number, userId: number) {
  const table = TABLES[def.target];
  const live = def.target === 'User' ? '' : ' and deleted_at is null'; // Topic and Reply have a default scope; User has none
  if (def.counterCache) {
    const exists = (await tx.query(`select 1 from ${table} where id = $1${live}`, [targetId]))[0];
    if (exists) {
      const n = Number((await tx.query('select count(*)::int as n from actions where action_type = $1 and target_type = $2 and target_id = $3', [def.type, def.target, targetId]))[0].n);
      await updateAttribute(tx, table, targetId, def.counterCache, n);
    }
  }
  if (def.userCounterCache) {
    const n = Number((await tx.query('select count(*)::int as n from actions where action_type = $1 and target_type = $2 and user_type = $3 and user_id = $4', [def.type, def.target, 'User', userId]))[0].n);
    await updateAttribute(tx, 'users', userId, def.userCounterCache, n);
  }
}

export async function createAction(def: ActionDef, userId: number, targetId: number, tx: Db = db): Promise<boolean> {
  if (!(await findAction(userId, def.type, def.target, targetId, tx))) {
    const t = nowSql();
    await tx.query('insert into actions (action_type, target_type, target_id, user_type, user_id, created_at, updated_at) values ($1, $2, $3, $4, $5, $6, $6)', [def.type, def.target, targetId, 'User', userId, t]);
  }
  await resetCounters(tx, def, targetId, userId);
  return true;
}

export async function destroyAction(def: ActionDef, userId: number, targetId: number, tx: Db = db): Promise<boolean> {
  const a = await findAction(userId, def.type, def.target, targetId, tx);
  if (!a) return true;
  await tx.query('delete from actions where id = $1', [a.id]);
  await resetCounters(tx, def, targetId, userId);
  return true;
}
