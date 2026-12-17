/**
 * Topic, Reply and their callbacks: the part of the original's models that the API's writes go through.
 * Written as plain functions over SQL; each says which ActiveRecord callback it stands for.
 */
import { createAction, ACTIONS } from './actions.js';
import { db, nowSql, transaction, type Db, type Row } from './db.js';
import { castInt, castString, RecordInvalid } from './rails.js';
import { findUserById, isAdmin, LOGIN_FORMAT, USER_STATE, type Reply, type Topic, type User } from './models.js';
import { config } from './config.js';

const blank = (v: unknown): boolean => v === null || v === undefined || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0);

/** "Validation failed: Title can't be blank, Body can't be blank" */
function invalid(messages: string[]): never {
  throw new RecordInvalid(`Validation failed: ${messages.join(', ')}`);
}

/**
 * Mentionable#extract_mentioned_users (before_save): when the body names someone (@login, 3 to 20 characters), the
 * ids of up to five users replace the stored list; a body without a mention leaves the stored list as it was.
 */
export async function mentionedUserIds(body: string, author: User | null, current: number[] = [], tx: Db = db): Promise<number[]> {
  let logins = [...body.matchAll(/@([A-Za-z0-9\-_.]{3,20})/g)].map((m) => m[1].toLowerCase());
  if (author) logins = logins.filter((l) => l !== author.login.toLowerCase());
  if (logins.length === 0) return current;
  const rows = await tx.query('select id from users where lower(login) = any($1::text[]) order by id limit 5', [logins]);
  return rows.map((r) => r.id);
}
void LOGIN_FORMAT;

/** Mentionable#send_mention_notification (after_create): one `mention` notification per mentioned user but the author. */
async function sendMentionNotifications(tx: Db, kind: 'Topic' | 'Reply', record: Row, mentioned: number[]) {
  const users = await tx.query('select id from users where id = any($1::int[]) order by id', [mentioned]);
  for (const u of users) {
    if (u.id === record.user_id) continue;
    const t = nowSql();
    if (kind === 'Reply') {
      await tx.query('insert into notifications (notify_type, actor_id, user_id, target_type, target_id, second_target_type, second_target_id, created_at, updated_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$8)', ['mention', record.user_id, u.id, 'Reply', record.id, 'Topic', record.topic_id, t]);
    } else {
      await tx.query('insert into notifications (notify_type, actor_id, user_id, target_type, target_id, created_at, updated_at) values ($1,$2,$3,$4,$5,$6,$6)', ['mention', record.user_id, u.id, 'Topic', record.id, t]);
    }
  }
}

/** Mentionable#delete_notification_mentions (after_destroy) */
export async function deleteNotificationMentions(tx: Db, kind: 'Topic' | 'Reply', id: number) {
  await tx.query("delete from notifications where notify_type = 'mention' and target_type = $1 and target_id = $2", [kind, id]);
}

export interface TopicInput {
  title: unknown;
  body: unknown;
  node_id: unknown;
}

/** POST /api/v3/topics: Topic.new + save! with the original's validations and callbacks. */
export async function createTopic(user: User, input: TopicInput): Promise<Topic> {
  const title = castString(input.title);
  const body = castString(input.body);
  const nodeId = castInt(input.node_id);
  const errors: string[] = [];
  if (blank(title)) errors.push("Title can't be blank");
  if (blank(body)) errors.push("Content can't be blank");
  if (blank(nodeId)) errors.push("Node can't be blank");
  if (errors.length) invalid(errors);
  for (const w of config.banWordsInBody.map((x) => x.trim())) if ((body as string).includes(w)) invalid([`Content Create failed, because content has sensitive word "${w}".`]);
  return transaction(async (tx) => {
    const mentioned = await mentionedUserIds(body as string, user, [], tx);
    const t = nowSql();
    const row = (
      await tx.query(
        `insert into topics (user_id, node_id, title, body, last_active_mark, mentioned_user_ids, created_at, updated_at)
         values ($1,$2,$3,$4,$5,$6,$7,$7) returning *`,
        [user.id, nodeId, title, body, await activeMark(tx), mentioned, t],
      )
    )[0];
    // counter_cache: true on user and node (UPDATE ... SET topics_count = topics_count + 1, updated_at untouched)
    await tx.query('update users set topics_count = coalesce(topics_count, 0) + 1 where id = $1', [user.id]);
    await tx.query('update nodes set topics_count = coalesce(topics_count, 0) + 1 where id = $1', [nodeId]);
    await sendMentionNotifications(tx, 'Topic', row, mentioned);
    await mentionTopicJob(tx, 'Topic', row);
    await topicReferenceJob(tx, 'Topic', row);
    await notifyTopicJob(tx, row);
    return row;
  });
}

export interface TopicUpdate {
  title: unknown;
  body: unknown;
  node_id: unknown;
}

/** The part of `Topic#save!` after the controller set the attributes: validations, before_save, UPDATE only when something changed. */
export async function saveTopic(topic: Topic, changes: Partial<Row>, actor: User): Promise<Topic> {
  const next = { ...topic, ...changes };
  const errors: string[] = [];
  if (blank(next.title)) errors.push("Title can't be blank");
  if (blank(next.body)) errors.push("Content can't be blank");
  if (blank(next.node_id)) errors.push("Node can't be blank");
  if (errors.length) invalid(errors);
  return transaction(async (tx) => {
    const author = await findUserById(next.user_id, tx);
    next.mentioned_user_ids = await mentionedUserIds(next.body, author, topic.mentioned_user_ids ?? [], tx);
    const cols = ['title', 'body', 'node_id', 'lock_node', 'mentioned_user_ids'];
    const changed = cols.filter((c) => JSON.stringify(next[c]) !== JSON.stringify(topic[c]));
    if (changed.length === 0) return topic;
    const t = nowSql();
    const sets = changed.map((c, i) => `${c} = $${i + 1}`);
    const row = (await tx.query(`update topics set ${sets.join(', ')}, updated_at = $${changed.length + 1} where id = $${changed.length + 2} returning *`, [...changed.map((c) => next[c]), t, topic.id]))[0];
    if (changed.includes('node_id')) {
      // belongs_to :node, counter_cache: true moves the count from the old node to the new one
      await tx.query('update nodes set topics_count = coalesce(topics_count, 0) - 1 where id = $1', [topic.node_id]);
      await tx.query('update nodes set topics_count = coalesce(topics_count, 0) + 1 where id = $1', [next.node_id]);
      // Topic::Notify: an admin or maintainer moving a topic tells its author
      if (isAdmin(actor) || actor.state === USER_STATE.maintainer) {
        if ((await tx.query('select 1 from nodes where id = $1', [next.node_id]))[0]) {
          const n = nowSql();
          await tx.query("insert into notifications (notify_type, user_id, target_type, target_id, second_target_type, second_target_id, created_at, updated_at) values ('node_changed',$1,'Topic',$2,'Node',$3,$4,$4)", [topic.user_id, topic.id, next.node_id, n]);
        }
      }
    }
    await mentionTopicJob(tx, 'Topic', row);
    await topicReferenceJob(tx, 'Topic', row);
    return row;
  });
}

/**
 * `Time.now.to_i`, the original's last_active_mark. With RWA_STRICT_ACTIVE_MARK=1 (the proof rig sets it, and its patch to the
 * original does the same) a mark is never equal to an existing one, so the topic list order does not depend on how many
 * requests fit in one second. Off by default: the original's plain seconds are kept.
 */
async function activeMark(tx: Db): Promise<number> {
  const now = Math.floor(Date.now() / 1000);
  if (process.env.RWA_STRICT_ACTIVE_MARK !== '1') return now;
  const top = Number((await tx.query('select coalesce(max(last_active_mark), 0) as m from topics'))[0].m);
  return Math.max(now, top + 1);
}

/** Topic#update_last_reply */
async function updateLastReply(tx: Db, topicId: number, reply: Reply | null, force = false): Promise<void> {
  if (!reply && !force) return;
  const topic = (await tx.query('select * from topics where id = $1 and deleted_at is null', [topicId]))[0];
  if (!topic) return;
  const created = Date.parse(String(topic.created_at).replace(' ', 'T') + 'Z');
  const monthAgo = new Date();
  monthAgo.setUTCMonth(monthAgo.getUTCMonth() - 1);
  const mark = created > monthAgo.getTime() ? await activeMark(tx) : topic.last_active_mark;
  const count = Number((await tx.query("select count(*)::int as n from replies where topic_id = $1 and deleted_at is null and action is null", [topicId]))[0].n);
  const lastUser = reply ? await findUserById(reply.user_id, tx) : null;
  const next = { last_active_mark: mark, replied_at: reply ? reply.created_at : null, replies_count: count, last_reply_id: reply ? reply.id : null, last_reply_user_id: reply ? reply.user_id : null, last_reply_user_login: lastUser ? lastUser.login : null };
  const changed = Object.keys(next).filter((k) => JSON.stringify((next as Row)[k]) !== JSON.stringify(topic[k]));
  if (changed.length === 0) return;
  await tx.query(`update topics set ${changed.map((c, i) => `${c} = $${i + 1}`).join(', ')}, updated_at = $${changed.length + 1} where id = $${changed.length + 2}`, [...changed.map((c) => (next as Row)[c]), nowSql(), topicId]);
}

/** Reply validations (`body` presence and uniqueness, ban words, closed topic). Returns messages in the original's order. */
async function replyErrors(tx: Db, reply: Row, topic: Topic | null): Promise<string[]> {
  const errors: string[] = [];
  const system = reply.action !== null && reply.action !== undefined && reply.action !== '';
  if (!system && blank(reply.body)) errors.push("Reply Content can't be blank");
  if (!system) {
    const dup = (await tx.query('select 1 from replies where body = $1 and topic_id = $2 and user_id = $3 and ($4::int is null or id <> $4) limit 1', [reply.body, reply.topic_id, reply.user_id, reply.id ?? null]))[0];
    if (dup) errors.push('Reply Content Cannot submit same content in repeatedly.');
  }
  const banWords = config.banWordsOnReply.map((x) => x.trim().toLowerCase());
  if (!system && typeof reply.body === 'string' && banWords.includes(reply.body.trim().toLowerCase())) errors.push('Reply Content Please do not reply to meaningless content. If you want to bookmark or like this Topic, please use the function behind the Topic.');
  if (topic && topic.closed_at !== null && !system) errors.push('Topic Topic has been closed, no longer accepting create or update replies.');
  return errors;
}

/** POST /api/v3/topics/:id/replies */
export async function createReply(user: User, topic: Topic, bodyInput: unknown): Promise<Reply> {
  const body = castString(bodyInput);
  return transaction(async (tx) => {
    const errors = await replyErrors(tx, { body, topic_id: topic.id, user_id: user.id, action: null }, topic);
    if (errors.length) invalid(errors);
    const mentioned = await mentionedUserIds(body as string, user, [], tx);
    const t = nowSql();
    const r = (await tx.query('insert into replies (user_id, topic_id, body, mentioned_user_ids, created_at, updated_at) values ($1,$2,$3,$4,$5,$5) returning *', [user.id, topic.id, body, mentioned, t]))[0];
    await tx.query('update users set replies_count = coalesce(replies_count, 0) + 1 where id = $1', [user.id]);
    await tx.query('update topics set updated_at = $1 where id = $2', [t, topic.id]); // belongs_to :topic, touch: true
    await sendMentionNotifications(tx, 'Reply', r, mentioned);
    await mentionTopicJob(tx, 'Reply', r);
    await topicReferenceJob(tx, 'Reply', r);
    // Reply::Voteable: a reply that starts with "+1" likes the topic (not one's own)
    if (/^(\+1|:\+1:|:thumbsup:|:plus1:|\u{1F44D})/u.test(String(body).trim()) && topic.user_id !== user.id) await createAction(ACTIONS.likeTopic, user.id, topic.id, tx);
    await notifyReplyJob(tx, r);
    await updateLastReply(tx, topic.id, r);
    return r;
  });
}

/** POST /api/v3/replies/:id */
export async function updateReply(reply: Reply, bodyInput: unknown): Promise<Reply> {
  const body = castString(bodyInput);
  return transaction(async (tx) => {
    const topic = (await tx.query('select * from topics where id = $1 and deleted_at is null', [reply.topic_id]))[0] ?? null;
    const errors = await replyErrors(tx, { ...reply, body }, topic);
    if (errors.length) invalid(errors);
    if (body === reply.body) return reply;
    const author = await findUserById(reply.user_id, tx);
    const mentioned = await mentionedUserIds(body as string, author, reply.mentioned_user_ids ?? [], tx);
    const t = nowSql();
    const r = (await tx.query('update replies set body = $1, mentioned_user_ids = $2, updated_at = $3 where id = $4 returning *', [body, mentioned, t, reply.id]))[0];
    await tx.query('update topics set updated_at = $1 where id = $2', [t, reply.topic_id]);
    await mentionTopicJob(tx, 'Reply', r);
    await topicReferenceJob(tx, 'Reply', r);
    return r;
  });
}

/** Reply#destroy (SoftDelete): the row stays, its notifications go, the topic is refreshed when the last replier's reply goes. */
export async function destroyReply(reply: Reply, tx?: Db): Promise<void> {
  const run = async (q: Db) => {
    const t = nowSql();
    await q.query('update replies set deleted_at = $1, updated_at = $1 where id = $2', [t, reply.id]);
    await q.query('update topics set updated_at = $1 where id = $2', [t, reply.topic_id]); // belongs_to :topic, touch: true
    const topic = (await q.query('select * from topics where id = $1 and deleted_at is null', [reply.topic_id]))[0];
    if (topic && topic.last_reply_user_id === reply.user_id) {
      const prev = (await q.query('select * from replies where topic_id = $1 and deleted_at is null and action is null and id <> $2 order by id desc limit 1', [reply.topic_id, reply.id]))[0] ?? null;
      await updateLastReply(q, reply.topic_id, prev, true);
    }
    if (topic) await q.query('update topics set updated_at = $1 where id = $2', [nowSql(), reply.topic_id]); // topic.touch
    await q.query("delete from notifications where notify_type = 'topic_reply' and target_type = 'Reply' and target_id = $1", [reply.id]);
    await deleteNotificationMentions(q, 'Reply', reply.id);
  };
  if (tx) await run(tx);
  else await transaction(run);
}

/** Topic#destroy_by(user): who_deleted is saved, the replies are destroyed one by one, the topic is soft deleted. */
export async function destroyTopicBy(topic: Topic, user: User): Promise<void> {
  await transaction(async (tx) => {
    await tx.query('update topics set who_deleted = $1, updated_at = $2 where id = $3', [user.login, nowSql(), topic.id]);
    const replies = await tx.query('select * from replies where topic_id = $1 and deleted_at is null order by id', [topic.id]);
    for (const r of replies) await destroyReply(r, tx);
    const t = nowSql();
    await tx.query('update topics set deleted_at = $1, updated_at = $1 where id = $2', [t, topic.id]);
    await deleteNotificationMentions(tx, 'Topic', topic.id);
  });
}

/** `Reply.create_system_event!`: a reply row with an action and an empty body (close, reopen, ban, excellent, unexcellent). */
export async function createSystemEvent(tx: Db, user: User, topicId: number, action: string, body = ''): Promise<void> {
  const t = nowSql();
  await tx.query('insert into replies (user_id, topic_id, body, action, mentioned_user_ids, created_at, updated_at) values ($1,$2,$3,$4,$5,$6,$6)', [user.id, topicId, body, action, [], t]);
  await tx.query('update users set replies_count = coalesce(replies_count, 0) + 1 where id = $1', [user.id]);
  await tx.query('update topics set updated_at = $1 where id = $2', [t, topicId]);
}

/** Topic#close!, open!, ban!, excellent!, unexcellent!, normal! */
export async function topicAction(topic: Topic, user: User, type: string): Promise<void> {
  await transaction(async (tx) => {
    const t = () => nowSql();
    const set = async (sql: string, p: unknown[] = []) => tx.query(`update topics set ${sql}, updated_at = $${p.length + 1} where id = $${p.length + 2}`, [...p, t(), topic.id]);
    switch (type) {
      case 'excellent':
        await createSystemEvent(tx, user, topic.id, 'excellent');
        await set('grade = 1');
        break;
      case 'unexcellent':
        await createSystemEvent(tx, user, topic.id, 'unexcellent');
        await set('grade = 0');
        break;
      case 'normal':
        await set('grade = 0');
        break;
      case 'ban':
        await set('grade = -1');
        await createSystemEvent(tx, user, topic.id, 'ban', '');
        break;
      case 'close':
        await createSystemEvent(tx, user, topic.id, 'close');
        await set('closed_at = $1', [t()]);
        break;
      case 'open':
        await set('closed_at = null');
        await createSystemEvent(tx, user, topic.id, 'reopen');
        break;
    }
  });
}

/** TOPIC_LINK_REGEXP of MentionTopic: links to topics of this site in the body */
function topicLinkIds(body: string): number[] {
  const re = new RegExp(`://${config.domain.replace(/[.*+?^${'$'}{}()|[\]\\]/g, '\\$&')}/topics/(\\d+)`, 'gi');
  return [...body.matchAll(re)].map((m) => Number(m[1]));
}

/**
 * after_save of MentionTopic -> MentionTopicJob (inline): every topic whose link is in the body gets a "mention" reply
 * pointing back at this topic or reply, unless it already has one for that target.
 */
export async function mentionTopicJob(tx: Db, kind: 'Topic' | 'Reply', row: Row): Promise<void> {
  const own = kind === 'Topic' ? row.id : row.topic_id;
  const ids = topicLinkIds(row.body ?? '').filter((id) => id !== own);
  if (ids.length === 0) return;
  const topics = await tx.query('select id, closed_at from topics where id = any($1::int[]) and deleted_at is null order by id', [ids]);
  for (const t of topics) {
    const exists = (await tx.query('select 1 from replies where topic_id = $1 and target_type = $2 and target_id = $3 and deleted_at is null limit 1', [t.id, kind, row.id]))[0];
    if (exists) continue;
    const now = nowSql();
    await tx.query("insert into replies (user_id, topic_id, body, action, target_type, target_id, mentioned_user_ids, created_at, updated_at) values ($1,$2,'','mention',$3,$4,$5,$6,$6)", [row.user_id, t.id, kind, row.id, [], now]);
    await tx.query('update users set replies_count = coalesce(replies_count, 0) + 1 where id = $1', [row.user_id]);
    await tx.query('update topics set updated_at = $1 where id = $2', [now, t.id]);
  }
}

/** after_commit of TopicReference -> TopicReferenceJob (inline) */
export async function topicReferenceJob(tx: Db, kind: 'Topic' | 'Reply', row: Row): Promise<void> {
  if (blank(row.body)) return;
  const referer = kind === 'Topic' ? row.id : row.topic_id;
  const ids = [...new Set([...String(row.body).matchAll(/\/topics\/(\d+)/g)].map((m) => Number(m[1])))].filter((id) => id !== referer);
  const exist = (await tx.query('select id from topics where id = any($1::int[]) and deleted_at is null', [ids])).map((r) => r.id);
  for (const target of exist) {
    const has = (await tx.query("select 1 from actions where action_type = 'reference' and target_type = 'Topic' and target_id = $1 and user_type = 'Topic' and user_id = $2", [target, referer]))[0];
    if (!has) {
      const t = nowSql();
      await tx.query("insert into actions (action_type, target_type, target_id, user_type, user_id, created_at, updated_at) values ('reference','Topic',$1,'Topic',$2,$3,$3)", [target, referer, t]);
    }
  }
  await tx.query('update topics set updated_at = $1 where id = any($2::int[])', [nowSql(), [referer, ...exist]]);
}

/** NotifyTopicJob: followers of the author hear about the new topic (not the author, not people already mentioned). */
export async function notifyTopicJob(tx: Db, topic: Row): Promise<void> {
  const followers = (await tx.query("select user_id from actions where action_type = 'follow' and target_type = 'User' and target_id = $1 and user_type = 'User' order by id", [topic.user_id])).map((r) => r.user_id);
  const mentioned: number[] = topic.mentioned_user_ids ?? [];
  const now = nowSql();
  for (const uid of followers) {
    if (mentioned.includes(uid) || uid === topic.user_id) continue;
    await tx.query("insert into notifications (notify_type, target_type, target_id, actor_id, user_id, created_at, updated_at) values ('topic','Topic',$1,$2,$3,$4,$4)", [topic.id, topic.user_id, uid, now]);
  }
}

/** NotifyReplyJob */
export async function notifyReplyJob(tx: Db, reply: Row): Promise<void> {
  if (reply.action) return;
  const topic = (await tx.query('select * from topics where id = $1 and deleted_at is null', [reply.topic_id]))[0];
  const topicFollowers = topic ? (await tx.query("select user_id from actions where action_type = 'follow' and target_type = 'Topic' and target_id = $1 and user_type = 'User' order by id", [topic.id])).map((r) => r.user_id) : [];
  const userFollowers = (await tx.query("select user_id from actions where action_type = 'follow' and target_type = 'User' and target_id = $1 and user_type = 'User' order by id", [reply.user_id])).map((r) => r.user_id);
  let ids: number[] = [...topicFollowers, ...userFollowers, topic ? topic.user_id : null].filter((x) => x !== null) as number[];
  ids = [...new Set(ids)].filter((x) => x !== reply.user_id && !(reply.mentioned_user_ids ?? []).includes(x));
  const now = nowSql();
  for (const uid of ids) {
    await tx.query("insert into notifications (notify_type, target_type, target_id, second_target_type, second_target_id, actor_id, user_id, created_at, updated_at) values ('topic_reply','Reply',$1,'Topic',$2,$3,$4,$5,$5)", [reply.id, reply.topic_id, reply.user_id, uid, now]);
  }
}
