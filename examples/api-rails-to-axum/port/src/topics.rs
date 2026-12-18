//! Topic, Reply and their callbacks (`app/models/topic.rb`, `reply.rb` and their concerns), the jobs the rig runs
//! inline, written as SQL in the order the callbacks run.

use crate::config;
use crate::db::{self, now, Conn, B};
use crate::models::{self, create_action, is_admin, state, LIKE_TOPIC, MAINTAINER};
use crate::rails::{gi, gs, is_null, Row, E, R};
use regex::Regex;
use serde_json::Value;
use std::sync::LazyLock;

fn blank_s(v: &Option<String>) -> bool {
    v.as_ref().is_none_or(|s| s.trim().is_empty())
}

fn invalid<T>(messages: &[String]) -> R<T> {
    Err(E::RecordInvalid(format!("Validation failed: {}", messages.join(", "))))
}

fn ids_of(v: Option<&Value>) -> Vec<i64> {
    v.and_then(|v| v.as_array()).map(|a| a.iter().filter_map(|x| x.as_i64()).collect()).unwrap_or_default()
}

fn i32s(v: &[i64]) -> Vec<i32> {
    v.iter().map(|x| *x as i32).collect()
}

/// `Mentionable#extract_mentioned_users`: up to five users named in the body replace the stored list; a body without a
/// mention keeps the list.
pub async fn mentioned_user_ids(c: &mut Conn, body: &str, author: Option<&Row>, current: Vec<i64>) -> R<Vec<i64>> {
    static RE: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"@([A-Za-z0-9\-_.]{3,20})").expect("mention"));
    let own = author.and_then(|a| gs(a, "login")).map(|l| l.to_lowercase());
    let logins: Vec<String> = RE.captures_iter(body).map(|m| m[1].to_lowercase()).filter(|l| Some(l) != own.as_ref()).collect();
    if logins.is_empty() {
        return Ok(current);
    }
    Ok(db::q(c, "select id from users where lower(login) = any($1::text[]) order by id limit 5", vec![B::Sa(logins)]).await?.iter().filter_map(|r| gi(r, "id")).collect())
}

/// `Mentionable#send_mention_notification`
async fn send_mention_notifications(c: &mut Conn, kind: &str, record: &Row, mentioned: &[i64]) -> R<()> {
    let users = db::q(c, "select id from users where id = any($1::int[]) order by id", vec![B::Ia(i32s(mentioned))]).await?;
    for u in users {
        let uid = gi(&u, "id");
        if uid == gi(record, "user_id") {
            continue;
        }
        let t = now();
        if kind == "Reply" {
            db::q(c, "insert into notifications (notify_type, actor_id, user_id, target_type, target_id, second_target_type, second_target_id, created_at, updated_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$8)",
                vec![db::s("mention"), B::I(gi(record, "user_id")), B::I(uid), db::s("Reply"), B::I(gi(record, "id")), db::s("Topic"), B::I(gi(record, "topic_id")), B::T(t)]).await?;
        } else {
            db::q(c, "insert into notifications (notify_type, actor_id, user_id, target_type, target_id, created_at, updated_at) values ($1,$2,$3,$4,$5,$6,$6)",
                vec![db::s("mention"), B::I(gi(record, "user_id")), B::I(uid), db::s("Topic"), B::I(gi(record, "id")), B::T(t)]).await?;
        }
    }
    Ok(())
}

pub async fn delete_notification_mentions(c: &mut Conn, kind: &str, id: i64) -> R<()> {
    db::q(c, "delete from notifications where notify_type = 'mention' and target_type = $1 and target_id = $2", vec![db::s(kind), db::i(id)]).await?;
    Ok(())
}

/// `Time.now.to_i`; with the rig's strict mark never equal to an existing mark.
async fn active_mark(c: &mut Conn) -> R<i64> {
    let n = chrono::Utc::now().timestamp();
    if !config::strict_active_mark() {
        return Ok(n);
    }
    let top = db::one(c, "select coalesce(max(last_active_mark), 0) as m from topics", vec![]).await?.and_then(|r| gi(&r, "m")).unwrap_or(0);
    Ok(n.max(top + 1))
}

/// POST /api/v3/topics: `Topic.new` + `save!` with the validations and callbacks.
pub async fn create_topic(c: &mut Conn, user: &Row, title: Option<String>, body: Option<String>, node_id: Option<i64>) -> R<Row> {
    let mut errors = Vec::new();
    if blank_s(&title) {
        errors.push("Title can't be blank".to_string());
    }
    if blank_s(&body) {
        errors.push("Content can't be blank".to_string());
    }
    if node_id.is_none() {
        errors.push("Node can't be blank".to_string());
    }
    if !errors.is_empty() {
        return invalid(&errors);
    }
    let body = body.unwrap_or_default();
    let mentioned = mentioned_user_ids(c, &body, Some(user), vec![]).await?;
    let t = now();
    let mark = active_mark(c).await?;
    let row = db::one(c, "insert into topics (user_id, node_id, title, body, last_active_mark, mentioned_user_ids, created_at, updated_at) values ($1,$2,$3,$4,$5,$6,$7,$7) returning *",
        vec![B::I(gi(user, "id")), B::I(node_id), B::S(title), db::s(&body), db::i(mark), B::Ia(i32s(&mentioned)), B::T(t)]).await?.ok_or_else(|| E::Server("insert".into()))?;
    db::q(c, "update users set topics_count = coalesce(topics_count, 0) + 1 where id = $1", vec![B::I(gi(user, "id"))]).await?;
    db::q(c, "update nodes set topics_count = coalesce(topics_count, 0) + 1 where id = $1", vec![B::I(node_id)]).await?;
    send_mention_notifications(c, "Topic", &row, &mentioned).await?;
    mention_topic_job(c, "Topic", &row).await?;
    topic_reference_job(c, "Topic", &row).await?;
    notify_topic_job(c, &row).await?;
    Ok(row)
}

/// `Topic#save!` after the controller set the attributes: validations, `before_save`, an UPDATE only for changes.
pub async fn save_topic(c: &mut Conn, topic: &Row, mut next: Row, actor: &Row) -> R<Row> {
    let mut errors = Vec::new();
    if blank_s(&gs(&next, "title")) {
        errors.push("Title can't be blank".to_string());
    }
    if blank_s(&gs(&next, "body")) {
        errors.push("Content can't be blank".to_string());
    }
    if is_null(&next, "node_id") {
        errors.push("Node can't be blank".to_string());
    }
    if !errors.is_empty() {
        return invalid(&errors);
    }
    let author = match gi(&next, "user_id") {
        Some(id) => models::find_user_by_id(c, id).await?,
        None => None,
    };
    let mentioned = mentioned_user_ids(c, &gs(&next, "body").unwrap_or_default(), author.as_ref(), ids_of(topic.get("mentioned_user_ids"))).await?;
    next.insert("mentioned_user_ids".into(), Value::Array(mentioned.iter().map(|x| Value::from(*x)).collect()));
    let cols = ["title", "body", "node_id", "lock_node", "mentioned_user_ids"];
    let changed: Vec<&str> = cols.iter().copied().filter(|k| next.get(*k) != topic.get(*k)).collect();
    if changed.is_empty() {
        return Ok(topic.clone());
    }
    let sets: Vec<String> = changed.iter().enumerate().map(|(i, k)| format!("{k} = ${}", i + 1)).collect();
    let sql = format!("update topics set {}, updated_at = ${} where id = ${} returning *", sets.join(", "), changed.len() + 1, changed.len() + 2);
    let mut binds = Vec::new();
    for k in &changed {
        let v = next.get(*k).cloned().unwrap_or(Value::Null);
        binds.push(match *k {
            "node_id" => B::I(v.as_i64()),
            "lock_node" => B::Bo(v.as_bool()),
            "mentioned_user_ids" => B::Ia(i32s(&ids_of(Some(&v)))),
            _ => B::S(v.as_str().map(|s| s.to_string())),
        });
    }
    binds.push(B::T(now()));
    binds.push(B::I(gi(topic, "id")));
    let row = db::one(c, &sql, binds).await?.ok_or_else(|| E::Server("update".into()))?;
    if changed.contains(&"node_id") {
        db::q(c, "update nodes set topics_count = coalesce(topics_count, 0) - 1 where id = $1", vec![B::I(gi(topic, "node_id"))]).await?;
        db::q(c, "update nodes set topics_count = coalesce(topics_count, 0) + 1 where id = $1", vec![B::I(gi(&next, "node_id"))]).await?;
        if is_admin(actor) || state(actor) == MAINTAINER {
            if db::one(c, "select 1 as x from nodes where id = $1", vec![B::I(gi(&next, "node_id"))]).await?.is_some() {
                db::q(c, "insert into notifications (notify_type, user_id, target_type, target_id, second_target_type, second_target_id, created_at, updated_at) values ('node_changed',$1,'Topic',$2,'Node',$3,$4,$4)",
                    vec![B::I(gi(topic, "user_id")), B::I(gi(topic, "id")), B::I(gi(&next, "node_id")), B::T(now())]).await?;
            }
        }
    }
    mention_topic_job(c, "Topic", &row).await?;
    topic_reference_job(c, "Topic", &row).await?;
    Ok(row)
}

/// `Topic#update_last_reply`
async fn update_last_reply(c: &mut Conn, topic_id: i64, reply: Option<&Row>, force: bool) -> R<()> {
    if reply.is_none() && !force {
        return Ok(());
    }
    let Some(topic) = db::one(c, "select * from topics where id = $1 and deleted_at is null", vec![db::i(topic_id)]).await? else { return Ok(()) };
    let created = gs(&topic, "created_at").and_then(|s| chrono::NaiveDateTime::parse_from_str(&s, "%Y-%m-%d %H:%M:%S%.f").ok());
    let month_ago = chrono::Utc::now().naive_utc().checked_sub_months(chrono::Months::new(1));
    let mark = if created.is_some() && month_ago.is_some() && created > month_ago { Value::from(active_mark(c).await?) } else { topic.get("last_active_mark").cloned().unwrap_or(Value::Null) };
    let count = db::one(c, "select count(*)::int as n from replies where topic_id = $1 and deleted_at is null and action is null", vec![db::i(topic_id)]).await?.and_then(|r| gi(&r, "n")).unwrap_or(0);
    let last_user = match reply.and_then(|r| gi(r, "user_id")) {
        Some(id) => models::find_user_by_id(c, id).await?,
        None => None,
    };
    let next: Vec<(&str, Value)> = vec![
        ("last_active_mark", mark),
        ("replied_at", reply.and_then(|r| r.get("created_at").cloned()).unwrap_or(Value::Null)),
        ("replies_count", Value::from(count)),
        ("last_reply_id", reply.and_then(|r| r.get("id").cloned()).unwrap_or(Value::Null)),
        ("last_reply_user_id", reply.and_then(|r| r.get("user_id").cloned()).unwrap_or(Value::Null)),
        ("last_reply_user_login", last_user.and_then(|u| u.get("login").cloned()).unwrap_or(Value::Null)),
    ];
    let changed: Vec<&(&str, Value)> = next.iter().filter(|(k, v)| topic.get(*k).unwrap_or(&Value::Null) != v).collect();
    if changed.is_empty() {
        return Ok(());
    }
    let sets: Vec<String> = changed
        .iter()
        .enumerate()
        .map(|(i, (k, _))| if *k == "replied_at" { format!("{k} = CAST(${} AS timestamp)", i + 1) } else { format!("{k} = ${}", i + 1) })
        .collect();
    let sql = format!("update topics set {}, updated_at = ${} where id = ${}", sets.join(", "), changed.len() + 1, changed.len() + 2);
    let mut binds: Vec<B> = changed
        .iter()
        .map(|(k, v)| match *k {
            "replied_at" | "last_reply_user_login" => B::S(v.as_str().map(|s| s.to_string())),
            _ => B::I(v.as_i64()),
        })
        .collect();
    binds.push(B::T(now()));
    binds.push(db::i(topic_id));
    db::q(c, &sql, binds).await?;
    Ok(())
}

/// Reply validations, in the original's order.
async fn reply_errors(c: &mut Conn, body: &Option<String>, topic_id: Option<i64>, user_id: Option<i64>, id: Option<i64>, system: bool, topic: Option<&Row>) -> R<Vec<String>> {
    let mut errors = Vec::new();
    if !system && blank_s(body) {
        errors.push("Reply Content can't be blank".to_string());
    }
    if !system {
        let dup = db::one(c, "select 1 as x from replies where body = $1 and topic_id = $2 and user_id = $3 and ($4::int is null or id <> $4) limit 1",
            vec![B::S(body.clone()), B::I(topic_id), B::I(user_id), B::I(id)]).await?;
        if dup.is_some() {
            errors.push("Reply Content Cannot submit same content in repeatedly.".to_string());
        }
    }
    if topic.is_some_and(|t| !is_null(t, "closed_at")) && !system {
        errors.push("Topic Topic has been closed, no longer accepting create or update replies.".to_string());
    }
    Ok(errors)
}

/// POST /api/v3/topics/:id/replies
pub async fn create_reply(c: &mut Conn, user: &Row, topic: &Row, body: Option<String>) -> R<Row> {
    let errors = reply_errors(c, &body, gi(topic, "id"), gi(user, "id"), None, false, Some(topic)).await?;
    if !errors.is_empty() {
        return invalid(&errors);
    }
    let text = body.clone().unwrap_or_default();
    let mentioned = mentioned_user_ids(c, &text, Some(user), vec![]).await?;
    let t = now();
    let r = db::one(c, "insert into replies (user_id, topic_id, body, mentioned_user_ids, created_at, updated_at) values ($1,$2,$3,$4,$5,$5) returning *",
        vec![B::I(gi(user, "id")), B::I(gi(topic, "id")), B::S(body.clone()), B::Ia(i32s(&mentioned)), B::T(t)]).await?.ok_or_else(|| E::Server("insert".into()))?;
    db::q(c, "update users set replies_count = coalesce(replies_count, 0) + 1 where id = $1", vec![B::I(gi(user, "id"))]).await?;
    db::q(c, "update topics set updated_at = $1 where id = $2", vec![B::T(t), B::I(gi(topic, "id"))]).await?;
    send_mention_notifications(c, "Reply", &r, &mentioned).await?;
    mention_topic_job(c, "Reply", &r).await?;
    topic_reference_job(c, "Reply", &r).await?;
    static VOTE: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^(\+1|:\+1:|:thumbsup:|:plus1:|\x{1F44D})").expect("vote"));
    if VOTE.is_match(text.trim()) && gi(topic, "user_id") != gi(user, "id") {
        create_action(c, &LIKE_TOPIC, gi(user, "id").unwrap_or(0), gi(topic, "id").unwrap_or(0)).await?;
    }
    notify_reply_job(c, &r).await?;
    update_last_reply(c, gi(topic, "id").unwrap_or(0), Some(&r), false).await?;
    Ok(r)
}

/// POST /api/v3/replies/:id
pub async fn update_reply(c: &mut Conn, reply: &Row, body: Option<String>) -> R<Row> {
    let topic = db::one(c, "select * from topics where id = $1 and deleted_at is null", vec![B::I(gi(reply, "topic_id"))]).await?;
    let system = gs(reply, "action").is_some_and(|a| !a.is_empty());
    let errors = reply_errors(c, &body, gi(reply, "topic_id"), gi(reply, "user_id"), gi(reply, "id"), system, topic.as_ref()).await?;
    if !errors.is_empty() {
        return invalid(&errors);
    }
    if body == gs(reply, "body") {
        return Ok(reply.clone());
    }
    let author = match gi(reply, "user_id") {
        Some(id) => models::find_user_by_id(c, id).await?,
        None => None,
    };
    let mentioned = mentioned_user_ids(c, body.as_deref().unwrap_or(""), author.as_ref(), ids_of(reply.get("mentioned_user_ids"))).await?;
    let t = now();
    let r = db::one(c, "update replies set body = $1, mentioned_user_ids = $2, updated_at = $3 where id = $4 returning *", vec![B::S(body), B::Ia(i32s(&mentioned)), B::T(t), B::I(gi(reply, "id"))])
        .await?
        .ok_or_else(|| E::Server("update".into()))?;
    db::q(c, "update topics set updated_at = $1 where id = $2", vec![B::T(t), B::I(gi(reply, "topic_id"))]).await?;
    mention_topic_job(c, "Reply", &r).await?;
    topic_reference_job(c, "Reply", &r).await?;
    Ok(r)
}

/// `Reply#destroy` (SoftDelete)
pub async fn destroy_reply(c: &mut Conn, reply: &Row) -> R<()> {
    let t = now();
    let id = gi(reply, "id");
    let topic_id = gi(reply, "topic_id");
    db::q(c, "update replies set deleted_at = $1, updated_at = $1 where id = $2", vec![B::T(t), B::I(id)]).await?;
    db::q(c, "update topics set updated_at = $1 where id = $2", vec![B::T(t), B::I(topic_id)]).await?;
    let topic = db::one(c, "select * from topics where id = $1 and deleted_at is null", vec![B::I(topic_id)]).await?;
    if let Some(tp) = &topic {
        if gi(tp, "last_reply_user_id") == gi(reply, "user_id") {
            let prev = db::one(c, "select * from replies where topic_id = $1 and deleted_at is null and action is null and id <> $2 order by id desc limit 1", vec![B::I(topic_id), B::I(id)]).await?;
            update_last_reply(c, topic_id.unwrap_or(0), prev.as_ref(), true).await?;
        }
        db::q(c, "update topics set updated_at = $1 where id = $2", vec![B::T(now()), B::I(topic_id)]).await?;
    }
    db::q(c, "delete from notifications where notify_type = 'topic_reply' and target_type = 'Reply' and target_id = $1", vec![B::I(id)]).await?;
    delete_notification_mentions(c, "Reply", id.unwrap_or(0)).await
}

/// `Topic#destroy_by(user)`
pub async fn destroy_topic_by(c: &mut Conn, topic: &Row, user: &Row) -> R<()> {
    let id = gi(topic, "id");
    db::q(c, "update topics set who_deleted = $1, updated_at = $2 where id = $3", vec![B::S(gs(user, "login")), B::T(now()), B::I(id)]).await?;
    let replies = db::q(c, "select * from replies where topic_id = $1 and deleted_at is null order by id", vec![B::I(id)]).await?;
    for r in &replies {
        destroy_reply(c, r).await?;
    }
    let t = now();
    db::q(c, "update topics set deleted_at = $1, updated_at = $1 where id = $2", vec![B::T(t), B::I(id)]).await?;
    delete_notification_mentions(c, "Topic", id.unwrap_or(0)).await
}

/// `Reply.create_system_event!`
async fn create_system_event(c: &mut Conn, user: &Row, topic_id: i64, action: &str) -> R<()> {
    let t = now();
    db::q(c, "insert into replies (user_id, topic_id, body, action, mentioned_user_ids, created_at, updated_at) values ($1,$2,$3,$4,$5,$6,$6)",
        vec![B::I(gi(user, "id")), db::i(topic_id), db::s(""), db::s(action), B::Ia(vec![]), B::T(t)]).await?;
    db::q(c, "update users set replies_count = coalesce(replies_count, 0) + 1 where id = $1", vec![B::I(gi(user, "id"))]).await?;
    db::q(c, "update topics set updated_at = $1 where id = $2", vec![B::T(t), db::i(topic_id)]).await?;
    Ok(())
}

async fn set_topic(c: &mut Conn, id: i64, set: &str, extra: Option<B>) -> R<()> {
    let mut binds = Vec::new();
    let n = if let Some(b) = extra {
        binds.push(b);
        1
    } else {
        0
    };
    binds.push(B::T(now()));
    binds.push(db::i(id));
    db::q(c, &format!("update topics set {set}, updated_at = ${} where id = ${}", n + 1, n + 2), binds).await?;
    Ok(())
}

/// `Topic#close!`, `open!`, `ban!`, `excellent!`, `unexcellent!`, `normal!`
pub async fn topic_action(c: &mut Conn, topic: &Row, user: &Row, kind: &str) -> R<()> {
    let id = gi(topic, "id").unwrap_or(0);
    match kind {
        "excellent" => {
            create_system_event(c, user, id, "excellent").await?;
            set_topic(c, id, "grade = 1", None).await?;
        }
        "unexcellent" => {
            create_system_event(c, user, id, "unexcellent").await?;
            set_topic(c, id, "grade = 0", None).await?;
        }
        "normal" => set_topic(c, id, "grade = 0", None).await?,
        "ban" => {
            set_topic(c, id, "grade = -1", None).await?;
            create_system_event(c, user, id, "ban").await?;
        }
        "close" => {
            create_system_event(c, user, id, "close").await?;
            set_topic(c, id, "closed_at = $1", Some(B::T(now()))).await?;
        }
        "open" => {
            set_topic(c, id, "closed_at = null", None).await?;
            create_system_event(c, user, id, "reopen").await?;
        }
        _ => {}
    }
    Ok(())
}

/// `MentionTopic`'s TOPIC_LINK_REGEXP: links to topics of this site.
fn topic_link_ids(body: &str) -> Vec<i64> {
    let re = Regex::new(&format!(r"(?i)://{}/topics/(\d+)", regex::escape(&config::domain()))).expect("topic link");
    re.captures_iter(body).filter_map(|m| m[1].parse().ok()).collect()
}

/// `MentionTopicJob`: every linked topic gets a `mention` reply pointing back, once per target.
pub async fn mention_topic_job(c: &mut Conn, kind: &str, row: &Row) -> R<()> {
    let own = if kind == "Topic" { gi(row, "id") } else { gi(row, "topic_id") };
    let ids: Vec<i64> = topic_link_ids(&gs(row, "body").unwrap_or_default()).into_iter().filter(|id| Some(*id) != own).collect();
    if ids.is_empty() {
        return Ok(());
    }
    let topics = db::q(c, "select id, closed_at from topics where id = any($1::int[]) and deleted_at is null order by id", vec![B::Ia(i32s(&ids))]).await?;
    let rid = gi(row, "id").unwrap_or(0).to_string();
    for t in topics {
        let exists = db::one(c, "select 1 as x from replies where topic_id = $1 and target_type = $2 and target_id = $3 and deleted_at is null limit 1", vec![B::I(gi(&t, "id")), db::s(kind), db::s(&rid)]).await?;
        if exists.is_some() {
            continue;
        }
        let n = now();
        db::q(c, "insert into replies (user_id, topic_id, body, action, target_type, target_id, mentioned_user_ids, created_at, updated_at) values ($1,$2,'','mention',$3,$4,$5,$6,$6)",
            vec![B::I(gi(row, "user_id")), B::I(gi(&t, "id")), db::s(kind), db::s(&rid), B::Ia(vec![]), B::T(n)]).await?;
        db::q(c, "update users set replies_count = coalesce(replies_count, 0) + 1 where id = $1", vec![B::I(gi(row, "user_id"))]).await?;
        db::q(c, "update topics set updated_at = $1 where id = $2", vec![B::T(n), B::I(gi(&t, "id"))]).await?;
    }
    Ok(())
}

/// `TopicReferenceJob`
pub async fn topic_reference_job(c: &mut Conn, kind: &str, row: &Row) -> R<()> {
    let body = gs(row, "body").unwrap_or_default();
    if body.trim().is_empty() {
        return Ok(());
    }
    let referer = if kind == "Topic" { gi(row, "id") } else { gi(row, "topic_id") }.unwrap_or(0);
    static RE: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"/topics/(\d+)").expect("ref"));
    let mut ids: Vec<i64> = Vec::new();
    for m in RE.captures_iter(&body) {
        if let Ok(id) = m[1].parse::<i64>() {
            if id != referer && !ids.contains(&id) {
                ids.push(id);
            }
        }
    }
    let exist: Vec<i64> = db::q(c, "select id from topics where id = any($1::int[]) and deleted_at is null", vec![B::Ia(i32s(&ids))]).await?.iter().filter_map(|r| gi(r, "id")).collect();
    for target in &exist {
        let has = db::one(c, "select 1 as x from actions where action_type = 'reference' and target_type = 'Topic' and target_id = $1 and user_type = 'Topic' and user_id = $2", vec![db::i(*target), db::i(referer)]).await?;
        if has.is_none() {
            db::q(c, "insert into actions (action_type, target_type, target_id, user_type, user_id, created_at, updated_at) values ('reference','Topic',$1,'Topic',$2,$3,$3)", vec![db::i(*target), db::i(referer), B::T(now())]).await?;
        }
    }
    let mut all = vec![referer];
    all.extend(exist);
    db::q(c, "update topics set updated_at = $1 where id = any($2::int[])", vec![B::T(now()), B::Ia(i32s(&all))]).await?;
    Ok(())
}

/// `NotifyTopicJob`
async fn notify_topic_job(c: &mut Conn, topic: &Row) -> R<()> {
    let author = gi(topic, "user_id");
    let followers: Vec<i64> = db::q(c, "select user_id from actions where action_type = 'follow' and target_type = 'User' and target_id = $1 and user_type = 'User' order by id", vec![B::I(author)]).await?.iter().filter_map(|r| gi(r, "user_id")).collect();
    let mentioned = ids_of(topic.get("mentioned_user_ids"));
    let n = now();
    for uid in followers {
        if mentioned.contains(&uid) || Some(uid) == author {
            continue;
        }
        db::q(c, "insert into notifications (notify_type, target_type, target_id, actor_id, user_id, created_at, updated_at) values ('topic','Topic',$1,$2,$3,$4,$4)", vec![B::I(gi(topic, "id")), B::I(author), db::i(uid), B::T(n)]).await?;
    }
    Ok(())
}

/// `NotifyReplyJob`
async fn notify_reply_job(c: &mut Conn, reply: &Row) -> R<()> {
    if gs(reply, "action").is_some_and(|a| !a.is_empty()) {
        return Ok(());
    }
    let topic = db::one(c, "select * from topics where id = $1 and deleted_at is null", vec![B::I(gi(reply, "topic_id"))]).await?;
    let mut ids: Vec<i64> = Vec::new();
    if let Some(t) = &topic {
        ids.extend(db::q(c, "select user_id from actions where action_type = 'follow' and target_type = 'Topic' and target_id = $1 and user_type = 'User' order by id", vec![B::I(gi(t, "id"))]).await?.iter().filter_map(|r| gi(r, "user_id")));
    }
    ids.extend(db::q(c, "select user_id from actions where action_type = 'follow' and target_type = 'User' and target_id = $1 and user_type = 'User' order by id", vec![B::I(gi(reply, "user_id"))]).await?.iter().filter_map(|r| gi(r, "user_id")));
    if let Some(t) = &topic {
        if let Some(u) = gi(t, "user_id") {
            ids.push(u);
        }
    }
    let mentioned = ids_of(reply.get("mentioned_user_ids"));
    let mut seen = Vec::new();
    for x in ids {
        if !seen.contains(&x) && Some(x) != gi(reply, "user_id") && !mentioned.contains(&x) {
            seen.push(x);
        }
    }
    let n = now();
    for uid in seen {
        db::q(c, "insert into notifications (notify_type, target_type, target_id, second_target_type, second_target_id, actor_id, user_id, created_at, updated_at) values ('topic_reply','Reply',$1,'Topic',$2,$3,$4,$5,$5)",
            vec![B::I(gi(reply, "id")), B::I(gi(reply, "topic_id")), B::I(gi(reply, "user_id")), db::i(uid), B::T(n)]).await?;
    }
    Ok(())
}
