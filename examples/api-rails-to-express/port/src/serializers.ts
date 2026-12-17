/** app/views/api/v3/application/_*.json.jbuilder, key for key. Each returns the object jbuilder would build. */
import { can } from './ability.js';
import { config } from './config.js';
import { db, type Row } from './db.js';
import { LEVEL_NAMES, userLevel, type Reply, type Topic, type User } from './models.js';
import { markdown } from './markdown.js';
import { cacheFragment, jsonTime } from './rails.js';

export interface View {
  /** `current_user` */
  me: User | null;
}

type Obj = Record<string, unknown>;

/** jbuilder leaves a key out when its block or partial produced nothing */
function set(o: Obj, key: string, value: unknown): void {
  if (value !== null && value !== undefined) o[key] = value;
}

export async function findTopic(id: number | null): Promise<Topic | null> {
  if (id === null) return null;
  return (await db.query('select * from topics where id = $1 and deleted_at is null', [id]))[0] ?? null;
}
export async function findReply(id: number | null): Promise<Reply | null> {
  if (id === null) return null;
  return (await db.query('select * from replies where id = $1 and deleted_at is null', [id]))[0] ?? null;
}

/** `_abilities.json.jbuilder` */
export async function abilities(v: View, kind: 'Topic' | 'Reply' | 'User', record: Row): Promise<Obj> {
  const out: Obj = {};
  if (kind === 'Topic') {
    const s = { kind: 'Topic' as const, topic: record };
    out.update = can(v.me, 'update', s);
    out.destroy = can(v.me, 'destroy', s);
    for (const a of ['ban', 'normal', 'excellent', 'unexcellent', 'close', 'open']) out[a] = can(v.me, a, s);
  } else if (kind === 'Reply') {
    const closed = await topicClosed(record);
    const s = { kind: 'Reply' as const, reply: record, topicClosed: closed };
    out.update = can(v.me, 'update', s);
    out.destroy = can(v.me, 'destroy', s);
  } else {
    const s = { kind: 'User' as const, user: record };
    out.update = can(v.me, 'update', s);
    out.destroy = can(v.me, 'destroy', s);
  }
  return out;
}

/** `topic: { closed?: true }` of the ability rule: the reply's topic, found through the default scope. */
export async function topicClosed(reply: Reply): Promise<boolean> {
  const t = (await db.query('select closed_at from topics where id = $1 and deleted_at is null', [reply.topic_id]))[0];
  return !!t && t.closed_at !== null;
}

export async function favoritesCount(userId: number): Promise<number> {
  return Number((await db.query("select count(*)::int as n from actions where action_type = 'favorite' and target_type = 'Topic' and user_type = 'User' and user_id = $1", [userId]))[0].n);
}

/** `_user.json.jbuilder`. The abilities and the e-mail sit INSIDE the cached fragment, as in the original. */
export async function userJson(v: View, user: User | null, detail = false): Promise<Obj | null> {
  if (!user) return null;
  const body = await cacheFragment('v1.1/user', user.id, detail ? 'detail' : '', user.updated_at, async () => {
    const o: Obj = { id: user.id, login: user.login, name: user.name };
    o.avatar_url = user.avatar ? null : letterAvatarUrl(user);
    if (detail) {
      o.location = user.location;
      o.company = user.company;
      o.twitter = user.twitter;
      o.website = user.website;
      o.tagline = user.tagline;
      o.github = user.github;
      o.created_at = jsonTime(user.created_at);
      o.topics_count = user.topics_count;
      o.replies_count = user.replies_count;
      o.following_count = user.following_count;
      o.followers_count = user.followers_count;
      o.favorites_count = await favoritesCount(user.id);
      o.level = userLevel(user);
      o.level_name = LEVEL_NAMES[userLevel(user)] ?? null;
      o.email = (v.me && user.id === v.me.id) || user.email_public ? user.email : '';
      o.bio = '';
    }
    o.abilities = await abilities(v, 'User', user);
    return o;
  });
  return body as Obj;
}

/** User#letter_avatar_url: first letter or digit of the login (the original's regexp is /([a-z0-9])/i). */
function letterAvatarUrl(user: User): string | null {
  if (!user.login) return null;
  const m = /([a-z0-9])/i.exec(user.login);
  const ch = m ? m[0].toLowerCase() : '-';
  return `${config.baseUrl}/system/letter_avatars/${ch}.png`;
}

async function userOf(id: number | null): Promise<User | null> {
  if (id === null || id === undefined) return null;
  return (await db.query('select * from users where id = $1', [id]))[0] ?? null;
}
async function nodeNameOf(id: number): Promise<string | null> {
  return (await db.query('select name from nodes where id = $1', [id]))[0]?.name ?? null;
}

/** `_topic.json.jbuilder` (`detail` adds body and body_html) */
export async function topicJson(v: View, topic: Topic | null, detail = false): Promise<Obj | null> {
  if (!topic) return null;
  const cached = (await cacheFragment('v1.1/topic', topic.id, detail ? 'detail' : '', topic.updated_at, async () => {
    const o: Obj = {
      id: topic.id,
      title: topic.title,
      created_at: jsonTime(topic.created_at),
      updated_at: jsonTime(topic.updated_at),
      replied_at: jsonTime(topic.replied_at),
      replies_count: topic.replies_count,
      node_id: topic.node_id,
      node_name: await nodeNameOf(topic.node_id),
      last_reply_user_id: topic.last_reply_user_id,
      last_reply_user_login: topic.last_reply_user_login,
      grade: GRADES[topic.grade] ?? null,
      likes_count: topic.likes_count,
      suggested_at: jsonTime(topic.suggested_at),
      closed_at: jsonTime(topic.closed_at),
      deleted: topic.deleted_at !== null,
    };
    const u = await userOf(topic.user_id);
    set(o, 'user', await userJson(v, u));
    o.excellent = topic.grade === 1 ? 1 : 0;
    if (detail) {
      o.body = topic.body;
      o.body_html = markdown(topic.body);
    }
    return o;
  })) as Obj;
  return { ...cached, hits: 0, abilities: await abilities(v, 'Topic', topic) };
}
export const GRADES: Record<number, string> = { [-1]: 'ban', 0: 'normal', 1: 'excellent' };

/** `_reply.json.jbuilder` */
export async function replyJson(v: View, reply: Reply | null, detail = false): Promise<Obj | null> {
  if (!reply) return null;
  const cached = (await cacheFragment('v1.2/reply', reply.id, detail ? 'detail' : '', reply.updated_at, async () => {
    const o: Obj = {
      id: reply.id,
      body_html: markdown(reply.body),
      body: reply.body,
      topic_id: reply.topic_id,
      created_at: jsonTime(reply.created_at),
      updated_at: jsonTime(reply.updated_at),
      likes_count: reply.likes_count,
      action: reply.action,
      target_type: reply.target_type,
      deleted: reply.deleted_at !== null,
    };
    set(o, 'user', await userJson(v, await userOf(reply.user_id)));
    if (detail) {
      const t = await findTopic(reply.topic_id);
      o.topic_title = t ? t.title : null;
    }
    return o;
  })) as Obj;
  const out: Obj = { ...cached };
  if (reply.action === 'mention') {
    if (reply.target_type === 'Topic') set(out, 'mention_topic', await topicJson(v, await findTopic(Number(reply.target_id))));
    else {
      const r = await findReply(Number(reply.target_id));
      set(out, 'mention_topic', await topicJson(v, r ? await findTopic(r.topic_id) : null));
    }
  }
  out.abilities = await abilities(v, 'Reply', reply);
  return out;
}

/** `_node.json.jbuilder` */
export async function nodeJson(node: Row | null): Promise<Obj | null> {
  if (!node) return null;
  return (await cacheFragment('v2/node', node.id, '', node.updated_at, async () => ({
    id: node.id,
    name: node.name,
    topics_count: node.topics_count,
    summary: node.summary,
    sort: node.sort,
    updated_at: jsonTime(node.updated_at),
    section_id: 1,
    section_name: 'Nodes',
  }))) as Obj;
}

/** `"topic_reply".classify` */
const classify = (s: string) => s.split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('');

/** `_notification.json.jbuilder` */
export async function notificationJson(v: View, n: Row): Promise<Obj> {
  return (await cacheFragment('v2/notification', n.id, '', n.updated_at, async () => {
    const o: Obj = { id: n.id, created_at: jsonTime(n.created_at), updated_at: jsonTime(n.updated_at) };
    o.type = classify(n.notify_type);
    o.read = n.read_at !== null;
    set(o, 'actor', await userJson(v, await userOf(n.actor_id)));
    const target = async () => (n.target_type === 'Topic' ? findTopic(n.target_id) : n.target_type === 'Reply' ? findReply(n.target_id) : null);
    const second = async () => (n.second_target_type === 'Topic' ? findTopic(n.second_target_id) : n.second_target_type === 'Node' ? ((await db.query('select * from nodes where id = $1', [n.second_target_id]))[0] ?? null) : null);
    if (n.notify_type !== 'mention') {
      o.mention_type = null;
      o.mention = null;
    } else {
      o.mention_type = n.target_type;
      const t = await target();
      set(o, 'mention', n.target_type === 'Topic' ? await topicJson(v, t) : n.target_type === 'Reply' ? await replyJson(v, t) : null);
    }
    let topic: Obj | null = null;
    if (n.notify_type === 'topic' || n.notify_type === 'node_changed') topic = await topicJson(v, await target());
    else if (n.notify_type === 'topic_reply') topic = await topicJson(v, await second());
    else if (n.notify_type === 'mention') topic = n.target_type === 'Topic' ? await topicJson(v, await target()) : n.target_type === 'Reply' ? await topicJson(v, await second()) : null;
    set(o, 'topic', topic);
    if (n.notify_type === 'topic_reply') set(o, 'reply', await replyJson(v, await target()));
    if (n.notify_type === 'node_changed') {
      const node = await second();
      if (node) o.node = await nodeJson(node);
    }
    return o;
  })) as Obj;
}
