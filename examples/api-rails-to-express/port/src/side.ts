/** Small jobs the original runs through ActiveJob and the Rails cache. */
import { db, nowSql, type Row } from './db.js';

/** Rails.cache `user:<id>:topic_read:<topic id>` (Redis in the original, process memory here; both are emptied by `rig.sh reset`). */
const topicRead = new Map<string, number>();

/** User#read_topic -> TopicReadJob (inline): the user's unread notifications about this topic and its replies become read. */
export async function readTopic(user: Row, topic: Row): Promise<void> {
  const key = `${user.id}:${topic.id}`;
  const last = topic.last_reply_id ?? -1;
  if (topicRead.get(key) === last) return;
  const replyIds = (await db.query('select id from replies where topic_id = $1 and deleted_at is null', [topic.id])).map((r) => r.id);
  await db.query(
    "update notifications set read_at = $1 where user_id = $2 and read_at is null and ((target_type = 'Topic' and target_id = $3) or (target_type = 'Reply' and target_id = any($4::int[])))",
    [nowSql(), user.id, topic.id, replyIds],
  );
  topicRead.set(key, last);
}
