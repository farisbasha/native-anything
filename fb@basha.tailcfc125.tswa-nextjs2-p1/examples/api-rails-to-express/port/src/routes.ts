/** Api::V3 controllers: one handler per action, written in the order the original runs its filters. */
import { ACTIONS, createAction, destroyAction } from './actions.js';
import { can } from './ability.js';
import { db, nowSql, transaction, type Row } from './db.js';
import { AccessDenied as AccessDeniedError, Ctx, Unauthorized } from './http/ctx.js';
import { findAction, findUserByLogin, findUserById, type Topic, type User } from './models.js';
import { castInt, castString, findId, pageOf, parameterMissing, RecordNotFound, ServerError, toI, AccessDenied } from './rails.js';
import { favoritesCount, findReply, findTopic, nodeJson, notificationJson, replyJson, topicJson, userJson, type View } from './serializers.js';
import { createReply, createTopic, destroyReply, destroyTopicBy, saveTopic, topicAction, updateReply } from './topics.js';
import { config } from './config.js';
import { clearFragments } from './rails.js';
import { readTopic } from './side.js';

void AccessDeniedError;
void clearFragments;

export interface Result {
  status?: number;
  body: unknown;
}
const ok = (): Result => ({ body: { ok: 1 } });
const json = (body: unknown, status = 200): Result => ({ status, body });
export type Handler = (c: Ctx) => Promise<Result>;

const view = async (c: Ctx): Promise<View> => ({ me: await c.currentUser() });
const blank = (v: unknown): boolean => v === null || v === undefined || v === false || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0) || (typeof v === 'object' && v !== null && !Array.isArray(v) && Object.keys(v).length === 0);
const RANGE_1_150 = { from: 1, to: 150 };

// ---- helpers shared by several actions -------------------------------------------------------------------------

async function topicOrNotFound(c: Ctx): Promise<Topic> {
  const t = await findTopic(findId(c.params.id));
  if (!t) throw new RecordNotFound();
  return t;
}

async function actionIds(userId: number, type: string, target: string): Promise<number[]> {
  return (await db.query('select target_id from actions where user_type = $1 and user_id = $2 and action_type = $3 and target_type = $4 order by id', ['User', userId, type, target])).map((r) => r.target_id);
}

const HIDE_NODES = config.nodeIdsHideInTopicsIndex;

// ---- root ---------------------------------------------------------------------------------------------------

const hello: Handler = async (c) => {
  const user = await c.authorize();
  c.optional('limit', { values: { from: 0, to: 100 } });
  const v: View = { me: user };
  const time = new Date().toISOString().replace('Z', '+00:00');
  return json({ user: await userJson(v, user, true), meta: { time } });
};

const notFound: Handler = async () => {
  throw new RecordNotFound();
};

// ---- nodes --------------------------------------------------------------------------------------------------

const nodesIndex: Handler = async () => {
  const nodes = await db.query('select * from nodes order by sort desc, id');
  void nodes;
  return json({ nodes: await Promise.all(nodes.map((n) => nodeJson(n))) });
};
const nodesShow: Handler = async (c) => {
  const id = findId(c.params.id);
  const n = id === null ? null : (await db.query('select * from nodes where id = $1', [id]))[0];
  if (!n) throw new RecordNotFound();
  return json({ node: await nodeJson(n), meta: null });
};

// ---- topics -------------------------------------------------------------------------------------------------

const topicsIndex: Handler = async (c) => {
  c.optional('type', { default: 'last_actived' });
  c.optional('node_id');
  c.optional('offset', { default: 0 });
  c.optional('limit', { default: 20, values: RANGE_1_150 });
  if (typeof c.params.type !== 'string') throw new ServerError('undefined method downcase');
  const type = c.params.type.toLowerCase();
  c.params.type = type;
  const me = await c.currentUser();

  const where: string[] = ['deleted_at is null', 'grade <> -1'];
  const args: unknown[] = [];
  if (blank(c.params.node_id)) {
    const hide = [...HIDE_NODES];
    if (me) {
      hide.push(...(await actionIds(me.id, 'block', 'Node')));
      const users = await actionIds(me.id, 'block', 'User');
      if (users.length) {
        args.push(users);
        where.push(`user_id <> all($${args.length}::int[])`);
      }
    }
    if (hide.length) {
      args.push([...new Set(hide)]);
      where.push(`node_id <> all($${args.length}::int[])`);
    }
  } else {
    if (typeof c.params.node_id === 'object') throw new ServerError('node_id is not a scalar');
    const nid = findId(c.params.node_id);
    const node = nid === null ? null : (await db.query('select id from nodes where id = $1', [nid]))[0];
    if (!node) throw new RecordNotFound();
    args.push(nid);
    where.push(`node_id = $${args.length}`);
  }
  let order = 'last_active_mark desc, id desc';
  if (type === 'recent') order = 'id desc';
  else if (type === 'no_reply') where.push('replies_count = 0');
  else if (type === 'popular') where.push('likes_count > 5');
  else if (type === 'excellent') {
    where.push('grade = 1');
    order = 'id desc';
  }
  const page = pageOf(c.params.offset, c.params.limit);
  const rows = await db.query(`select * from topics where ${where.join(' and ')} order by ${order} limit ${page.limit ?? 'all'} offset ${page.offset}`, args);
  const v: View = { me };
  const out = [];
  for (const t of rows) out.push(await topicJson(v, t));
  return json({ topics: out });
};

const topicsShow: Handler = async (c) => {
  const topic = await topicOrNotFound(c);
  const me = await c.currentUser();
  const meta = { followed: false, liked: false, favorited: false };
  if (me) {
    await readTopic(me, topic);
    meta.followed = !!(await findAction(me.id, 'follow', 'Topic', topic.id));
    meta.liked = !!(await findAction(me.id, 'like', 'Topic', topic.id));
    meta.favorited = !!(await findAction(me.id, 'favorite', 'Topic', topic.id));
  }
  return json({ topic: await topicJson({ me }, topic, true), meta });
};

const topicsCreate: Handler = async (c) => {
  const me = await c.authorize();
  c.requires('title');
  c.requires('body');
  c.requires('node_id');
  if (!can(me, 'create', { kind: 'TopicClass' })) throw new AccessDenied('The current user does not have permission to create Topic.');
  const topic = await createTopic(me, { title: c.params.title, body: c.params.body, node_id: c.params.node_id });
  return json({ topic: await topicJson({ me }, topic, true), meta: null });
};

const topicsUpdate: Handler = async (c) => {
  const me = await c.authorize();
  const topic = await topicOrNotFound(c);
  c.requires('title');
  c.requires('body');
  c.requires('node_id');
  const s = { kind: 'Topic' as const, topic };
  if (!can(me, 'update', s)) throw new AccessDenied();
  const changes: Record<string, unknown> = {};
  const canLock = can(me, 'lock_node', s);
  if (topic.lock_node === false || canLock) {
    // Only an admin or maintainer can move a topic whose node is locked
    changes.node_id = castInt(c.params.node_id);
    if (changes.node_id !== topic.node_id || canLock) changes.lock_node = true;
  }
  changes.title = castString(c.params.title);
  changes.body = castString(c.params.body);
  const saved = await saveTopic(topic, changes, me);
  return json({ topic: await topicJson({ me }, saved, true), meta: null });
};

const topicsDestroy: Handler = async (c) => {
  const me = await c.authorize();
  const topic = await topicOrNotFound(c);
  if (!can(me, 'destroy', { kind: 'Topic', topic })) throw new AccessDenied();
  await destroyTopicBy(topic, me);
  return ok();
};

const topicsReplies: Handler = async (c) => {
  const isPost = c.req.method === 'POST';
  if (isPost) {
    // `doorkeeper_authorize!` inside the action renders the 401 but does not stop the action: the rest runs with whoever
    // the token names (an expired token still names someone), and the second render ends as a 500.
    let unauthorized = false;
    try {
      await c.authorize();
    } catch (e) {
      if (!(e instanceof Unauthorized)) throw e;
      unauthorized = true;
    }
    const topic = await topicOrNotFound(c);
    const run = async (): Promise<Result> => {
      const me = await c.currentUser();
      c.requires('body');
      if (!can(me, 'create', { kind: 'ReplyClass' })) throw new AccessDenied('The current user does not have permission to reply to topics.');
      const reply = await createReply(me as User, topic, c.params.body);
      return json({ reply: await replyJson({ me }, reply, true), meta: null });
    };
    if (!unauthorized) return run();
    try {
      await run();
    } catch {
      // the controller's rescue_from renders too: a second render
    }
    throw new ServerError('AbstractController::DoubleRenderError');
  }
  const topic = await topicOrNotFound(c);
  if (c.params.limit === undefined || c.params.limit === null || c.params.limit === false) c.params.limit = 20;
  const me = await c.currentUser();
  const offset = toI(c.params.offset);
  const limit = toI(c.params.limit);
  const page = pageOf(offset, limit);
  const rows = await db.query(`select * from replies where topic_id = $1 order by id limit ${page.limit} offset ${page.offset}`, [topic.id]);
  let liked: number[] = [];
  if (me && rows.length) {
    liked = (await db.query("select target_id from actions where user_type = 'User' and user_id = $1 and action_type = 'like' and target_type = 'Reply' and target_id = any($2::int[]) order by id", [me.id, rows.map((r) => r.id)])).map((r) => r.target_id);
  }
  const v: View = { me };
  const out = [];
  for (const r of rows) out.push(await replyJson(v, r));
  return json({ replies: out, meta: { user_liked_reply_ids: liked } });
};

function topicToggle(kind: 'follow' | 'unfollow' | 'favorite' | 'unfavorite'): Handler {
  return async (c) => {
    const me = await c.authorize();
    const topic = await topicOrNotFound(c);
    if (kind === 'follow') await createAction(ACTIONS.followTopic, me.id, topic.id);
    else if (kind === 'unfollow') await destroyAction(ACTIONS.followTopic, me.id, topic.id);
    else if (kind === 'favorite') await createAction(ACTIONS.favoriteTopic, me.id, topic.id);
    else await destroyAction(ACTIONS.favoriteTopic, me.id, topic.id);
    return ok();
  };
}

const topicsBan: Handler = async (c) => {
  const me = await c.authorize();
  const topic = await topicOrNotFound(c);
  if (!can(me, 'ban', { kind: 'Topic', topic })) throw new AccessDenied("The current user does not have the authority to block other people's topics.");
  await topicAction(topic, me, 'ban');
  return ok();
};

const topicsAction: Handler = async (c) => {
  const me = await c.authorize();
  const topic = await topicOrNotFound(c);
  const type = c.params.type;
  // `params[:type].to_sym`: nil and non-strings raise (a 500)
  if (typeof type !== 'string') throw new ServerError('undefined method to_sym');
  if (!can(me, type, { kind: 'Topic', topic })) throw new AccessDenied();
  if (['excellent', 'unexcellent', 'normal', 'ban', 'close', 'open'].includes(type)) await topicAction(topic, me, type);
  return ok();
};

// ---- replies -----------------------------------------------------------------------------------------------

async function replyOrNotFound(c: Ctx) {
  const r = await findReply(findId(c.params.id));
  if (!r) throw new RecordNotFound();
  return r;
}
const repliesShow: Handler = async (c) => {
  const reply = await replyOrNotFound(c);
  return json({ reply: await replyJson(await view(c), reply, true), meta: null });
};
const repliesUpdate: Handler = async (c) => {
  const me = await c.authorize();
  const reply = await replyOrNotFound(c);
  const topicClosed = ((await db.query('select closed_at from topics where id = $1 and deleted_at is null', [reply.topic_id]))[0]?.closed_at ?? null) !== null;
  if (!can(me, 'update', { kind: 'Reply', reply, topicClosed })) throw new AccessDenied();
  c.requires('body');
  const saved = await updateReply(reply, c.params.body);
  return json({ reply: await replyJson({ me }, saved, true), meta: null });
};
const repliesDestroy: Handler = async (c) => {
  const me = await c.authorize();
  const reply = await replyOrNotFound(c);
  const topicClosed = ((await db.query('select closed_at from topics where id = $1 and deleted_at is null', [reply.topic_id]))[0]?.closed_at ?? null) !== null;
  if (!can(me, 'destroy', { kind: 'Reply', reply, topicClosed })) throw new AccessDenied();
  await destroyReply(reply);
  return ok();
};

// ---- likes -------------------------------------------------------------------------------------------------

function likes(create: boolean): Handler {
  return async (c) => {
    const me = await c.authorize();
    c.requires('obj_type', { values: ['topic', 'reply'] });
    c.requires('obj_id');
    const isTopic = c.params.obj_type === 'topic';
    const id = findId(c.params.obj_id);
    const target = isTopic ? await findTopic(id) : await findReply(id);
    if (!target) throw new RecordNotFound();
    if (create) {
      if (target.user_id !== me.id) await createAction(isTopic ? ACTIONS.likeTopic : ACTIONS.likeReply, me.id, target.id);
    } else await destroyAction(isTopic ? ACTIONS.likeTopic : ACTIONS.likeReply, me.id, target.id);
    const fresh = isTopic ? await findTopic(target.id) : await findReply(target.id);
    return json({ obj_type: c.params.obj_type, obj_id: target.id, count: fresh ? fresh.likes_count : target.likes_count });
  };
}

// ---- notifications -----------------------------------------------------------------------------------------

const notificationsIndex: Handler = async (c) => {
  const me = await c.authorize();
  c.optional('offset', { default: 0 });
  c.optional('limit', { default: 20, values: RANGE_1_150 });
  const page = pageOf(c.params.offset, c.params.limit);
  const rows = await db.query(`select * from notifications where user_id = $1 order by id desc limit ${page.limit ?? 'all'} offset ${page.offset}`, [me.id]);
  const out = [];
  for (const n of rows) out.push(await notificationJson({ me }, n));
  return json({ notifications: out });
};
const notificationsRead: Handler = async (c) => {
  const me = await c.authorize();
  c.requires('ids');
  const raw = c.params.ids;
  const list = (Array.isArray(raw) ? raw : [raw]).map((x) => castInt(x)).filter((x): x is number => x !== null && findId(x) !== null);
  if (list.length) await db.query('update notifications set read_at = $1 where user_id = $2 and id = any($3::int[])', [nowSql(), me.id, list]);
  return ok();
};
const notificationsAll: Handler = async (c) => {
  const me = await c.authorize();
  await db.query('delete from notifications where user_id = $1', [me.id]);
  return ok();
};
const notificationsUnread: Handler = async (c) => {
  const me = await c.authorize();
  const n = (await db.query('select count(*)::int as n from notifications where user_id = $1 and read_at is null', [me.id]))[0].n;
  return json({ count: n });
};
const notificationsDestroy: Handler = async (c) => {
  const me = await c.authorize();
  const id = findId(c.params.id);
  const n = id === null ? null : (await db.query('select id from notifications where user_id = $1 and id = $2', [me.id, id]))[0];
  if (!n) throw new RecordNotFound();
  await db.query('delete from notifications where id = $1', [n.id]);
  return ok();
};

// ---- devices -----------------------------------------------------------------------------------------------

function devices(create: boolean): Handler {
  return async (c) => {
    const me = await c.authorize();
    // before_action: requires! platform, then token (type: String is not enforced)
    c.requires('platform', { values: ['ios', 'android'] });
    c.requires('token');
    if (typeof c.params.platform !== 'string') throw new ServerError('undefined method downcase');
    const platform = c.params.platform.toLowerCase() === 'ios' ? 0 : 1;
    const token = castString(c.params.token);
    if (create) {
      const t = nowSql();
      await transaction(async (tx) => {
        const found = (await tx.query('select id from devices where user_id = $1 and platform = $2 and token = $3', [me.id, platform, token]))[0];
        if (found) await tx.query('update devices set last_actived_at = $1, updated_at = $1 where id = $2', [t, found.id]);
        else if (token === null || token.trim() === '') throw new RecordInvalidError("Validation failed: Token can't be blank");
        else await tx.query('insert into devices (platform, user_id, token, last_actived_at, created_at, updated_at) values ($1,$2,$3,$4,$4,$4)', [platform, me.id, token, t]);
      });
    } else await db.query('delete from devices where user_id = $1 and platform = $2 and token = $3', [me.id, platform, token]);
    return ok();
  };
}
import { RecordInvalid as RecordInvalidError } from './rails.js';

// ---- users -------------------------------------------------------------------------------------------------

async function userOrNotFound(c: Ctx): Promise<User> {
  const slug = typeof c.params.id === 'string' ? c.params.id : '';
  const u = await findUserByLogin(slug);
  if (!u) throw new RecordNotFound();
  return u;
}

const usersIndex: Handler = async (c) => {
  c.optional('limit', { default: 20, values: { from: 1, to: 100 } });
  let limit = toI(c.params.limit);
  if (limit > 100) limit = 100;
  const rows = await db.query("select u.* from counters c join users u on u.id = c.countable_id where c.countable_type = 'User' and c.key = 'yearly_replies_count' order by c.value desc, c.id limit $1", [limit]);
  const v = await view(c);
  const out = [];
  for (const u of rows) out.push(await userJson(v, u));
  return json({ users: out });
};
const usersMe: Handler = async (c) => {
  const me = await c.authorize();
  return json({ user: await userJson({ me }, me, true), meta: null });
};
const usersShow: Handler = async (c) => {
  const user = await userOrNotFound(c);
  const me = await c.currentUser();
  const meta = { followed: false, blocked: false };
  if (me) {
    meta.followed = !!(await findAction(me.id, 'follow', 'User', user.id));
    meta.blocked = !!(await findAction(me.id, 'block', 'User', user.id));
  }
  return json({ user: await userJson({ me }, user, true), meta });
};

function paging(c: Ctx) {
  c.optional('offset', { default: 0 });
  c.optional('limit', { default: 20, values: RANGE_1_150 });
  return pageOf(c.params.offset, c.params.limit);
}

const usersTopics: Handler = async (c) => {
  const user = await userOrNotFound(c);
  c.optional('order', { default: 'recent', values: ['recent', 'likes', 'replies'] });
  const page = paging(c);
  const order = c.params.order === 'likes' ? 'likes_count desc, id desc' : c.params.order === 'replies' ? 'replies_count desc, id desc' : 'id desc';
  const rows = await db.query(`select * from topics where user_id = $1 and deleted_at is null order by ${order} limit ${page.limit ?? 'all'} offset ${page.offset}`, [user.id]);
  const v = await view(c);
  const out = [];
  for (const t of rows) out.push(await topicJson(v, t));
  return json({ topics: out });
};
const usersReplies: Handler = async (c) => {
  const user = await userOrNotFound(c);
  c.optional('order', { default: 'recent', values: ['recent'] });
  const page = paging(c);
  const rows = await db.query(`select * from replies where user_id = $1 and deleted_at is null order by id desc limit ${page.limit ?? 'all'} offset ${page.offset}`, [user.id]);
  const v = await view(c);
  const out = [];
  for (const r of rows) out.push(await replyJson(v, r, true));
  return json({ replies: out });
};
const usersFavorites: Handler = async (c) => {
  const user = await userOrNotFound(c);
  const page = paging(c);
  const rows = await db.query(
    `select t.* from topics t join actions a on a.target_id = t.id where a.action_type = 'favorite' and a.target_type = 'Topic' and a.user_type = 'User' and a.user_id = $1 and t.deleted_at is null order by a.id desc limit ${page.limit ?? 'all'} offset ${page.offset}`,
    [user.id],
  );
  const v = await view(c);
  const out = [];
  for (const t of rows) out.push(await topicJson(v, t));
  return json({ topics: out });
};
function userList(key: 'followers' | 'following' | 'blocked'): Handler {
  return async (c) => {
    let me: User | null = null;
    if (key === 'blocked') me = await c.authorize();
    const user = await userOrNotFound(c);
    const page = paging(c);
    if (key === 'blocked' && me!.id !== user.id) throw new AccessDenied('不可以获取其他人的 block_users 列表。');
    let sql: string;
    if (key === 'followers') sql = `select u.* from users u join actions a on a.user_id = u.id where a.action_type = 'follow' and a.target_type = 'User' and a.user_type = 'User' and a.target_id = $1 order by a.id asc`;
    else if (key === 'following') sql = `select u.* from users u join actions a on a.target_id = u.id where a.action_type = 'follow' and a.target_type = 'User' and a.user_type = 'User' and a.user_id = $1 order by a.id asc`;
    else sql = `select u.* from users u join actions a on a.target_id = u.id where a.action_type = 'block' and a.target_type = 'User' and a.user_type = 'User' and a.user_id = $1 order by a.id asc`;
    const rows = await db.query(`${sql} limit ${page.limit ?? 'all'} offset ${page.offset}`, [user.id]);
    const v = await view(c);
    const out = [];
    for (const u of rows) out.push(await userJson(v, u));
    return json({ [key]: out });
  };
}
function userToggle(kind: 'follow' | 'unfollow' | 'block' | 'unblock'): Handler {
  return async (c) => {
    const me = await c.authorize();
    const user = await userOrNotFound(c);
    if (kind === 'follow') {
      // User#follow_user of the Followable module is shadowed by the one action_store defines on the class: no notification
      await createAction(ACTIONS.followUser, me.id, user.id);
    } else if (kind === 'unfollow') await destroyAction(ACTIONS.followUser, me.id, user.id);
    else if (kind === 'block') await createAction(ACTIONS.blockUser, me.id, user.id);
    else await destroyAction(ACTIONS.blockUser, me.id, user.id);
    return ok();
  };
}

// ---- photos (upload is not ported: an upload needs object storage) ------------------------------------------

const photosCreate: Handler = async (c) => {
  await c.authorize();
  c.requires('file');
  throw new ServerError('photo upload is not part of the port');
};

// ---- route table -------------------------------------------------------------------------------------------

/** `noAction`: the route exists, the controller has no such action (ActionNotFound: the 404 page). */
export const NO_ACTION: unique symbol = Symbol('no-action');
type Entry = { methods: string[]; pattern: RegExp; keys: string[]; handler: Handler | typeof NO_ACTION };

function route(methods: string, path: string, handler: Handler | typeof NO_ACTION): Entry {
  const keys: string[] = [];
  const src = path.replace(/:(\w+)/g, (_m, k: string) => {
    keys.push(k);
    return '([^/.?]+)';
  });
  return { methods: methods.split('|'), pattern: new RegExp(`^${src}$`), keys, handler };
}

/** `resources :name` with the controller's own actions; whatever it lacks answers ActionNotFound. */
function resources(name: string, a: Partial<Record<'index' | 'create' | 'show' | 'update' | 'destroy', Handler>>, members: Entry[] = []): Entry[] {
  const R = (m: string, p: string, h?: Handler) => route(m, `/api/v3/${name}${p}`, h ?? NO_ACTION);
  return [
    ...members,
    R('GET', '', a.index),
    R('POST', '', a.create),
    R('GET', '/new'),
    R('GET', '/:id/edit'),
    R('GET', '/:id', a.show),
    R('PATCH|PUT', '/:id', a.update),
    R('DELETE', '/:id', a.destroy),
  ];
}
/** `resource :name` (singular) */
function singular(name: string, a: Partial<Record<'create' | 'destroy', Handler>>): Entry[] {
  const R = (m: string, p: string, h?: Handler) => route(m, `/api/v3/${name}${p}`, h ?? NO_ACTION);
  return [R('GET', '/new'), R('GET', '/edit'), R('POST', '', a.create), R('GET', ''), R('PATCH|PUT', ''), R('DELETE', '', a.destroy)];
}

const m = (method: string, path: string, h: Handler) => route(method, `/api/v3${path}`, h);

export const ROUTES: Entry[] = [
  m('GET', '/hello', hello),
  ...singular('devices', { create: devices(true), destroy: devices(false) }),
  ...singular('likes', { create: likes(true), destroy: likes(false) }),
  ...resources('nodes', { index: nodesIndex, show: nodesShow }),
  ...resources('photos', { create: photosCreate }),
  ...resources(
    'notifications',
    { index: notificationsIndex, destroy: notificationsDestroy },
    [m('POST', '/notifications/read', notificationsRead), m('GET', '/notifications/unread_count', notificationsUnread), m('DELETE', '/notifications/all', notificationsAll)],
  ),
  ...resources(
    'topics',
    { index: topicsIndex, create: topicsCreate, show: topicsShow, update: topicsUpdate, destroy: topicsDestroy },
    [
      m('POST', '/topics/:id', topicsUpdate),
      m('GET', '/topics/:id/replies', topicsReplies),
      m('POST', '/topics/:id/replies', topicsReplies),
      m('POST', '/topics/:id/follow', topicToggle('follow')),
      m('POST', '/topics/:id/unfollow', topicToggle('unfollow')),
      m('POST', '/topics/:id/favorite', topicToggle('favorite')),
      m('POST', '/topics/:id/unfavorite', topicToggle('unfavorite')),
      m('POST', '/topics/:id/ban', topicsBan),
      m('POST', '/topics/:id/action', topicsAction),
    ],
  ),
  ...resources('replies', { show: repliesShow, update: repliesUpdate, destroy: repliesDestroy }, [m('POST', '/replies/:id', repliesUpdate)]),
  ...resources(
    'users',
    { index: usersIndex, show: usersShow },
    [
      m('GET', '/users/me', usersMe),
      m('GET', '/users/:id/topics', usersTopics),
      m('GET', '/users/:id/replies', usersReplies),
      m('GET', '/users/:id/favorites', usersFavorites),
      m('GET', '/users/:id/followers', userList('followers')),
      m('GET', '/users/:id/following', userList('following')),
      m('GET', '/users/:id/blocked', userList('blocked')),
      m('POST', '/users/:id/follow', userToggle('follow')),
      m('POST', '/users/:id/unfollow', userToggle('unfollow')),
      m('POST', '/users/:id/block', userToggle('block')),
      m('POST', '/users/:id/unblock', userToggle('unblock')),
    ],
  ),
  route('GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD', '/api/v3/(.*)', notFound),
];

export { Unauthorized, favoritesCount };
