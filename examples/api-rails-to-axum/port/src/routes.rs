//! `Api::V3` controllers: one handler per action, with the filters in the original's order, and the route table as
//! `rails routes` lists it (actions the controller lacks answer `ActionNotFound`).

use crate::ctx::{Ctx, Values};
use crate::db::{self, now, Conn, B};
use crate::models::{self, can, create_action, destroy_action, find_action, Subject};
use crate::rails::{cast_int, cast_string, find_id, gi, page_of, to_i, Row, E, R};
use crate::topics;
use crate::views::{self, find_reply, find_topic};
use regex::Regex;
use serde_json::{json, Map, Value};
use std::collections::HashMap;
use std::sync::{LazyLock, Mutex};

pub struct Out {
    pub status: u16,
    pub body: Value,
}

fn ok() -> R<Out> {
    Ok(Out { status: 200, body: json!({ "ok": 1 }) })
}
fn out(body: Value) -> R<Out> {
    Ok(Out { status: 200, body })
}

fn blank(v: Option<&Value>) -> bool {
    match v {
        None | Some(Value::Null) | Some(Value::Bool(false)) => true,
        Some(Value::String(s)) => s.trim().is_empty(),
        Some(Value::Array(a)) => a.is_empty(),
        Some(Value::Object(o)) => o.is_empty(),
        _ => false,
    }
}

fn limit_sql(l: Option<i64>) -> String {
    l.map(|x| x.to_string()).unwrap_or_else(|| "all".into())
}

async fn topic_or_404(ctx: &mut Ctx, c: &mut Conn) -> R<Row> {
    let id = find_id(ctx.param("id")?.as_ref());
    find_topic(c, id).await?.ok_or(E::NotFound)
}

async fn reply_or_404(ctx: &mut Ctx, c: &mut Conn) -> R<Row> {
    let id = find_id(ctx.param("id")?.as_ref());
    find_reply(c, id).await?.ok_or(E::NotFound)
}

async fn user_or_404(ctx: &mut Ctx, c: &mut Conn) -> R<Row> {
    let slug = match ctx.param("id")? {
        Some(Value::String(s)) => s,
        _ => String::new(),
    };
    models::find_user_by_login(c, &slug).await?.ok_or(E::NotFound)
}

fn id_of(r: &Row) -> i64 {
    gi(r, "id").unwrap_or(0)
}

/// `Rails.cache` `user:<id>:topic_read:<topic id>` (Redis in the original, process memory here).
static TOPIC_READ: LazyLock<Mutex<HashMap<String, i64>>> = LazyLock::new(|| Mutex::new(HashMap::new()));

/// `User#read_topic` -> `TopicReadJob`: the user's unread notifications about the topic and its replies become read.
async fn read_topic(c: &mut Conn, user: &Row, topic: &Row) -> R<()> {
    let key = format!("{}:{}", id_of(user), id_of(topic));
    let last = gi(topic, "last_reply_id").unwrap_or(-1);
    if TOPIC_READ.lock().expect("topic read").get(&key) == Some(&last) {
        return Ok(());
    }
    let ids: Vec<i32> = db::q(c, "select id from replies where topic_id = $1 and deleted_at is null", vec![db::i(id_of(topic))]).await?.iter().filter_map(|r| gi(r, "id")).map(|x| x as i32).collect();
    db::q(c, "update notifications set read_at = $1 where user_id = $2 and read_at is null and ((target_type = 'Topic' and target_id = $3) or (target_type = 'Reply' and target_id = any($4::int[])))",
        vec![B::T(now()), db::i(id_of(user)), db::i(id_of(topic)), B::Ia(ids)]).await?;
    TOPIC_READ.lock().expect("topic read").insert(key, last);
    Ok(())
}

#[derive(Clone, Copy)]
pub enum H {
    Hello,
    NotFound,
    NodesIndex,
    NodesShow,
    TopicsIndex,
    TopicsShow,
    TopicsCreate,
    TopicsUpdate,
    TopicsDestroy,
    TopicsReplies,
    TopicToggle(&'static str),
    TopicsBan,
    TopicsAction,
    RepliesShow,
    RepliesUpdate,
    RepliesDestroy,
    Likes(bool),
    NotificationsIndex,
    NotificationsRead,
    NotificationsAll,
    NotificationsUnread,
    NotificationsDestroy,
    Devices(bool),
    UsersIndex,
    UsersMe,
    UsersShow,
    UsersTopics,
    UsersReplies,
    UsersFavorites,
    UserList(&'static str),
    UserToggle(&'static str),
    PhotosCreate,
}

const RANGE_1_150: Values = Values::Range(1, 150);

pub async fn run(h: H, ctx: &mut Ctx, c: &mut Conn) -> R<Out> {
    match h {
        H::Hello => {
            let user = ctx.authorize(c).await?;
            ctx.optional("limit", None, Some(Values::Range(0, 100)))?;
            let time = chrono::Utc::now().format("%Y-%m-%dT%H:%M:%S%.3f+00:00").to_string();
            let u = views::user_json(c, Some(&user), Some(&user), true).await?;
            out(json!({ "user": u, "meta": { "time": time } }))
        }
        H::NotFound => Err(E::NotFound),
        H::NodesIndex => {
            let nodes = db::q(c, "select * from nodes order by sort desc, id", vec![]).await?;
            out(json!({ "nodes": nodes.iter().map(views::node_json).collect::<Vec<_>>() }))
        }
        H::NodesShow => {
            let id = find_id(ctx.param("id")?.as_ref());
            let n = match id {
                Some(id) => db::one(c, "select * from nodes where id = $1", vec![db::i(id)]).await?,
                None => None,
            };
            let n = n.ok_or(E::NotFound)?;
            out(json!({ "node": views::node_json(&n), "meta": null }))
        }
        H::TopicsIndex => topics_index(ctx, c).await,
        H::TopicsShow => {
            let topic = topic_or_404(ctx, c).await?;
            let me = ctx.current_user(c).await?;
            let mut meta = json!({ "followed": false, "liked": false, "favorited": false });
            if let Some(me) = &me {
                read_topic(c, me, &topic).await?;
                meta["followed"] = json!(find_action(c, id_of(me), "follow", "Topic", id_of(&topic)).await?.is_some());
                meta["liked"] = json!(find_action(c, id_of(me), "like", "Topic", id_of(&topic)).await?.is_some());
                meta["favorited"] = json!(find_action(c, id_of(me), "favorite", "Topic", id_of(&topic)).await?.is_some());
            }
            let t = views::topic_json(c, me.as_ref(), Some(&topic), true).await?;
            out(json!({ "topic": t, "meta": meta }))
        }
        H::TopicsCreate => {
            let me = ctx.authorize(c).await?;
            ctx.requires("title", None)?;
            ctx.requires("body", None)?;
            ctx.requires("node_id", None)?;
            if !can(Some(&me), "create", &Subject::TopicClass) {
                return Err(E::AccessDenied("The current user does not have permission to create Topic.".into()));
            }
            let title = cast_string(ctx.param("title")?.as_ref());
            let body = cast_string(ctx.param("body")?.as_ref());
            let node = cast_int(ctx.param("node_id")?.as_ref());
            let topic = topics::create_topic(c, &me, title, body, node).await?;
            let t = views::topic_json(c, Some(&me), Some(&topic), true).await?;
            out(json!({ "topic": t, "meta": null }))
        }
        H::TopicsUpdate => {
            let me = ctx.authorize(c).await?;
            let topic = topic_or_404(ctx, c).await?;
            ctx.requires("title", None)?;
            ctx.requires("body", None)?;
            ctx.requires("node_id", None)?;
            let s = Subject::Topic(&topic);
            if !can(Some(&me), "update", &s) {
                return Err(E::AccessDenied(String::new()));
            }
            let mut next = topic.clone();
            let can_lock = can(Some(&me), "lock_node", &s);
            if topic.get("lock_node") == Some(&Value::Bool(false)) || can_lock {
                let nid = cast_int(ctx.param("node_id")?.as_ref());
                next.insert("node_id".into(), nid.map(Value::from).unwrap_or(Value::Null));
                if next.get("node_id") != topic.get("node_id") || can_lock {
                    next.insert("lock_node".into(), Value::Bool(true));
                }
            }
            next.insert("title".into(), cast_string(ctx.param("title")?.as_ref()).map(Value::String).unwrap_or(Value::Null));
            next.insert("body".into(), cast_string(ctx.param("body")?.as_ref()).map(Value::String).unwrap_or(Value::Null));
            let saved = topics::save_topic(c, &topic, next, &me).await?;
            let t = views::topic_json(c, Some(&me), Some(&saved), true).await?;
            out(json!({ "topic": t, "meta": null }))
        }
        H::TopicsDestroy => {
            let me = ctx.authorize(c).await?;
            let topic = topic_or_404(ctx, c).await?;
            if !can(Some(&me), "destroy", &Subject::Topic(&topic)) {
                return Err(E::AccessDenied(String::new()));
            }
            topics::destroy_topic_by(c, &topic, &me).await?;
            ok()
        }
        H::TopicsReplies => topics_replies(ctx, c).await,
        H::TopicToggle(kind) => {
            let me = ctx.authorize(c).await?;
            let topic = topic_or_404(ctx, c).await?;
            match kind {
                "follow" => create_action(c, &models::FOLLOW_TOPIC, id_of(&me), id_of(&topic)).await?,
                "unfollow" => destroy_action(c, &models::FOLLOW_TOPIC, id_of(&me), id_of(&topic)).await?,
                "favorite" => create_action(c, &models::FAVORITE_TOPIC, id_of(&me), id_of(&topic)).await?,
                _ => destroy_action(c, &models::FAVORITE_TOPIC, id_of(&me), id_of(&topic)).await?,
            }
            ok()
        }
        H::TopicsBan => {
            let me = ctx.authorize(c).await?;
            let topic = topic_or_404(ctx, c).await?;
            if !can(Some(&me), "ban", &Subject::Topic(&topic)) {
                return Err(E::AccessDenied("The current user does not have the authority to block other people's topics.".into()));
            }
            topics::topic_action(c, &topic, &me, "ban").await?;
            ok()
        }
        H::TopicsAction => {
            let me = ctx.authorize(c).await?;
            let topic = topic_or_404(ctx, c).await?;
            let Some(Value::String(kind)) = ctx.param("type")? else { return Err(E::Server("undefined method to_sym".into())) };
            if !can(Some(&me), &kind, &Subject::Topic(&topic)) {
                return Err(E::AccessDenied(String::new()));
            }
            if ["excellent", "unexcellent", "normal", "ban", "close", "open"].contains(&kind.as_str()) {
                topics::topic_action(c, &topic, &me, &kind).await?;
            }
            ok()
        }
        H::RepliesShow => {
            let reply = reply_or_404(ctx, c).await?;
            let me = ctx.current_user(c).await?;
            let r = views::reply_json(c, me.as_ref(), Some(&reply), true).await?;
            out(json!({ "reply": r, "meta": null }))
        }
        H::RepliesUpdate => {
            let me = ctx.authorize(c).await?;
            let reply = reply_or_404(ctx, c).await?;
            let closed = views::topic_closed(c, &reply).await?;
            if !can(Some(&me), "update", &Subject::Reply(&reply, closed)) {
                return Err(E::AccessDenied(String::new()));
            }
            ctx.requires("body", None)?;
            let saved = topics::update_reply(c, &reply, cast_string(ctx.param("body")?.as_ref())).await?;
            let r = views::reply_json(c, Some(&me), Some(&saved), true).await?;
            out(json!({ "reply": r, "meta": null }))
        }
        H::RepliesDestroy => {
            let me = ctx.authorize(c).await?;
            let reply = reply_or_404(ctx, c).await?;
            let closed = views::topic_closed(c, &reply).await?;
            if !can(Some(&me), "destroy", &Subject::Reply(&reply, closed)) {
                return Err(E::AccessDenied(String::new()));
            }
            topics::destroy_reply(c, &reply).await?;
            ok()
        }
        H::Likes(create) => {
            let me = ctx.authorize(c).await?;
            ctx.requires("obj_type", Some(Values::List(&["topic", "reply"])))?;
            ctx.requires("obj_id", None)?;
            let obj_type = ctx.param("obj_type")?.unwrap_or(Value::Null);
            let is_topic = obj_type == json!("topic");
            let id = find_id(ctx.param("obj_id")?.as_ref());
            let target = if is_topic { find_topic(c, id).await? } else { find_reply(c, id).await? };
            let target = target.ok_or(E::NotFound)?;
            let def = if is_topic { &models::LIKE_TOPIC } else { &models::LIKE_REPLY };
            if create {
                if gi(&target, "user_id") != gi(&me, "id") {
                    create_action(c, def, id_of(&me), id_of(&target)).await?;
                }
            } else {
                destroy_action(c, def, id_of(&me), id_of(&target)).await?;
            }
            let fresh = if is_topic { find_topic(c, Some(id_of(&target))).await? } else { find_reply(c, Some(id_of(&target))).await? };
            let count = fresh.as_ref().unwrap_or(&target).get("likes_count").cloned().unwrap_or(Value::Null);
            out(json!({ "obj_type": obj_type, "obj_id": id_of(&target), "count": count }))
        }
        H::NotificationsIndex => {
            let me = ctx.authorize(c).await?;
            ctx.optional("offset", Some(json!(0)), None)?;
            ctx.optional("limit", Some(json!(20)), Some(RANGE_1_150))?;
            let (o, l) = page_of(ctx.param("offset")?.as_ref(), ctx.param("limit")?.as_ref())?;
            let rows = db::q(c, &format!("select * from notifications where user_id = $1 order by id desc limit {} offset {o}", limit_sql(l)), vec![db::i(id_of(&me))]).await?;
            let mut list = Vec::new();
            for n in &rows {
                list.push(views::notification_json(c, Some(&me), n).await?);
            }
            out(json!({ "notifications": list }))
        }
        H::NotificationsRead => {
            let me = ctx.authorize(c).await?;
            ctx.requires("ids", None)?;
            let raw = ctx.param("ids")?.unwrap_or(Value::Null);
            let items = match raw {
                Value::Array(a) => a,
                other => vec![other],
            };
            let list: Vec<i32> = items.iter().filter_map(|x| cast_int(Some(x))).filter(|x| find_id(Some(&Value::from(*x))).is_some()).map(|x| x as i32).collect();
            if !list.is_empty() {
                db::q(c, "update notifications set read_at = $1 where user_id = $2 and id = any($3::int[])", vec![B::T(now()), db::i(id_of(&me)), B::Ia(list)]).await?;
            }
            ok()
        }
        H::NotificationsAll => {
            let me = ctx.authorize(c).await?;
            db::q(c, "delete from notifications where user_id = $1", vec![db::i(id_of(&me))]).await?;
            ok()
        }
        H::NotificationsUnread => {
            let me = ctx.authorize(c).await?;
            let n = db::one(c, "select count(*)::int as n from notifications where user_id = $1 and read_at is null", vec![db::i(id_of(&me))]).await?.and_then(|r| gi(&r, "n")).unwrap_or(0);
            out(json!({ "count": n }))
        }
        H::NotificationsDestroy => {
            let me = ctx.authorize(c).await?;
            let id = find_id(ctx.param("id")?.as_ref());
            let n = match id {
                Some(id) => db::one(c, "select id from notifications where user_id = $1 and id = $2", vec![db::i(id_of(&me)), db::i(id)]).await?,
                None => None,
            };
            let n = n.ok_or(E::NotFound)?;
            db::q(c, "delete from notifications where id = $1", vec![B::I(gi(&n, "id"))]).await?;
            ok()
        }
        H::Devices(create) => {
            let me = ctx.authorize(c).await?;
            ctx.requires("platform", Some(Values::List(&["ios", "android"])))?;
            ctx.requires("token", None)?;
            let Some(Value::String(p)) = ctx.param("platform")? else { return Err(E::Server("undefined method downcase".into())) };
            let platform = if p.to_lowercase() == "ios" { 0 } else { 1 };
            let token = cast_string(ctx.param("token")?.as_ref());
            if create {
                let t = now();
                let found = db::one(c, "select id from devices where user_id = $1 and platform = $2 and token = $3", vec![db::i(id_of(&me)), db::i(platform), B::S(token.clone())]).await?;
                if let Some(f) = found {
                    db::q(c, "update devices set last_actived_at = $1, updated_at = $1 where id = $2", vec![B::T(t), B::I(gi(&f, "id"))]).await?;
                } else if token.as_ref().is_none_or(|s| s.trim().is_empty()) {
                    return Err(E::RecordInvalid("Validation failed: Token can't be blank".into()));
                } else {
                    db::q(c, "insert into devices (platform, user_id, token, last_actived_at, created_at, updated_at) values ($1,$2,$3,$4,$4,$4)", vec![db::i(platform), db::i(id_of(&me)), B::S(token), B::T(t)]).await?;
                }
            } else {
                db::q(c, "delete from devices where user_id = $1 and platform = $2 and token = $3", vec![db::i(id_of(&me)), db::i(platform), B::S(token)]).await?;
            }
            ok()
        }
        H::UsersIndex => {
            ctx.optional("limit", Some(json!(20)), Some(Values::Range(1, 100)))?;
            let limit = to_i(ctx.param("limit")?.as_ref())?.min(100);
            let rows = db::q(c, "select u.* from counters c join users u on u.id = c.countable_id where c.countable_type = 'User' and c.key = 'yearly_replies_count' order by c.value desc, c.id limit $1", vec![db::i(limit)]).await?;
            let me = ctx.current_user(c).await?;
            let mut list = Vec::new();
            for u in &rows {
                list.push(views::user_json(c, me.as_ref(), Some(u), false).await?);
            }
            out(json!({ "users": list }))
        }
        H::UsersMe => {
            let me = ctx.authorize(c).await?;
            let u = views::user_json(c, Some(&me), Some(&me), true).await?;
            out(json!({ "user": u, "meta": null }))
        }
        H::UsersShow => {
            let user = user_or_404(ctx, c).await?;
            let me = ctx.current_user(c).await?;
            let mut meta = json!({ "followed": false, "blocked": false });
            if let Some(me) = &me {
                meta["followed"] = json!(find_action(c, id_of(me), "follow", "User", id_of(&user)).await?.is_some());
                meta["blocked"] = json!(find_action(c, id_of(me), "block", "User", id_of(&user)).await?.is_some());
            }
            let u = views::user_json(c, me.as_ref(), Some(&user), true).await?;
            out(json!({ "user": u, "meta": meta }))
        }
        H::UsersTopics => {
            let user = user_or_404(ctx, c).await?;
            ctx.optional("order", Some(json!("recent")), Some(Values::List(&["recent", "likes", "replies"])))?;
            let (o, l) = paging(ctx)?;
            let order = match ctx.param("order")? {
                Some(Value::String(s)) if s == "likes" => "likes_count desc, id desc",
                Some(Value::String(s)) if s == "replies" => "replies_count desc, id desc",
                _ => "id desc",
            };
            let rows = db::q(c, &format!("select * from topics where user_id = $1 and deleted_at is null order by {order} limit {} offset {o}", limit_sql(l)), vec![db::i(id_of(&user))]).await?;
            let me = ctx.current_user(c).await?;
            let mut list = Vec::new();
            for t in &rows {
                list.push(views::topic_json(c, me.as_ref(), Some(t), false).await?);
            }
            out(json!({ "topics": list }))
        }
        H::UsersReplies => {
            let user = user_or_404(ctx, c).await?;
            ctx.optional("order", Some(json!("recent")), Some(Values::List(&["recent"])))?;
            let (o, l) = paging(ctx)?;
            let rows = db::q(c, &format!("select * from replies where user_id = $1 and deleted_at is null order by id desc limit {} offset {o}", limit_sql(l)), vec![db::i(id_of(&user))]).await?;
            let me = ctx.current_user(c).await?;
            let mut list = Vec::new();
            for r in &rows {
                list.push(views::reply_json(c, me.as_ref(), Some(r), true).await?);
            }
            out(json!({ "replies": list }))
        }
        H::UsersFavorites => {
            let user = user_or_404(ctx, c).await?;
            let (o, l) = paging(ctx)?;
            let sql = format!("select t.* from topics t join actions a on a.target_id = t.id where a.action_type = 'favorite' and a.target_type = 'Topic' and a.user_type = 'User' and a.user_id = $1 and t.deleted_at is null order by a.id desc limit {} offset {o}", limit_sql(l));
            let rows = db::q(c, &sql, vec![db::i(id_of(&user))]).await?;
            let me = ctx.current_user(c).await?;
            let mut list = Vec::new();
            for t in &rows {
                list.push(views::topic_json(c, me.as_ref(), Some(t), false).await?);
            }
            out(json!({ "topics": list }))
        }
        H::UserList(key) => {
            let me = if key == "blocked" { Some(ctx.authorize(c).await?) } else { None };
            let user = user_or_404(ctx, c).await?;
            let (o, l) = paging(ctx)?;
            if key == "blocked" && me.as_ref().map(id_of) != Some(id_of(&user)) {
                return Err(E::AccessDenied("不可以获取其他人的 block_users 列表。".into()));
            }
            let sql = match key {
                "followers" => "select u.* from users u join actions a on a.user_id = u.id where a.action_type = 'follow' and a.target_type = 'User' and a.user_type = 'User' and a.target_id = $1 order by a.id asc",
                "following" => "select u.* from users u join actions a on a.target_id = u.id where a.action_type = 'follow' and a.target_type = 'User' and a.user_type = 'User' and a.user_id = $1 order by a.id asc",
                _ => "select u.* from users u join actions a on a.target_id = u.id where a.action_type = 'block' and a.target_type = 'User' and a.user_type = 'User' and a.user_id = $1 order by a.id asc",
            };
            let rows = db::q(c, &format!("{sql} limit {} offset {o}", limit_sql(l)), vec![db::i(id_of(&user))]).await?;
            let viewer = ctx.current_user(c).await?;
            let mut list = Vec::new();
            for u in &rows {
                list.push(views::user_json(c, viewer.as_ref(), Some(u), false).await?);
            }
            let mut m = Map::new();
            m.insert(key.into(), Value::Array(list.into_iter().map(|x| x.unwrap_or(Value::Null)).collect()));
            out(Value::Object(m))
        }
        H::UserToggle(kind) => {
            let me = ctx.authorize(c).await?;
            let user = user_or_404(ctx, c).await?;
            match kind {
                "follow" => create_action(c, &models::FOLLOW_USER, id_of(&me), id_of(&user)).await?,
                "unfollow" => destroy_action(c, &models::FOLLOW_USER, id_of(&me), id_of(&user)).await?,
                "block" => create_action(c, &models::BLOCK_USER, id_of(&me), id_of(&user)).await?,
                _ => destroy_action(c, &models::BLOCK_USER, id_of(&me), id_of(&user)).await?,
            }
            ok()
        }
        H::PhotosCreate => {
            ctx.authorize(c).await?;
            ctx.requires("file", None)?;
            Err(E::Server("photo upload is not part of the port".into()))
        }
    }
}

fn paging(ctx: &mut Ctx) -> R<(i64, Option<i64>)> {
    ctx.optional("offset", Some(json!(0)), None)?;
    ctx.optional("limit", Some(json!(20)), Some(RANGE_1_150))?;
    page_of(ctx.param("offset")?.as_ref(), ctx.param("limit")?.as_ref())
}

async fn topics_index(ctx: &mut Ctx, c: &mut Conn) -> R<Out> {
    ctx.optional("type", Some(json!("last_actived")), None)?;
    ctx.optional("node_id", None, None)?;
    ctx.optional("offset", Some(json!(0)), None)?;
    ctx.optional("limit", Some(json!(20)), Some(RANGE_1_150))?;
    let Some(Value::String(kind)) = ctx.param("type")? else { return Err(E::Server("undefined method downcase".into())) };
    let kind = kind.to_lowercase();
    ctx.params()?.insert("type".into(), json!(kind));
    let me = ctx.current_user(c).await?;
    let mut wh: Vec<String> = vec!["deleted_at is null".into(), "grade <> -1".into()];
    let mut binds: Vec<B> = Vec::new();
    let node = ctx.param("node_id")?;
    if blank(node.as_ref()) {
        let mut hide: Vec<i64> = Vec::new();
        if let Some(me) = &me {
            hide.extend(models::action_target_ids(c, id_of(me), "block", "Node").await?);
            let users = models::action_target_ids(c, id_of(me), "block", "User").await?;
            if !users.is_empty() {
                binds.push(B::Ia(users.iter().map(|x| *x as i32).collect()));
                wh.push(format!("user_id <> all(${}::int[])", binds.len()));
            }
        }
        if !hide.is_empty() {
            let mut uniq: Vec<i64> = Vec::new();
            for x in hide {
                if !uniq.contains(&x) {
                    uniq.push(x);
                }
            }
            let hide = uniq;
            binds.push(B::Ia(hide.iter().map(|x| *x as i32).collect()));
            wh.push(format!("node_id <> all(${}::int[])", binds.len()));
        }
    } else {
        if matches!(node, Some(Value::Object(_)) | Some(Value::Array(_))) {
            return Err(E::Server("node_id is not a scalar".into()));
        }
        let nid = find_id(node.as_ref());
        let found = match nid {
            Some(id) => db::one(c, "select id from nodes where id = $1", vec![db::i(id)]).await?,
            None => None,
        };
        if found.is_none() {
            return Err(E::NotFound);
        }
        binds.push(B::I(nid));
        wh.push(format!("node_id = ${}", binds.len()));
    }
    let mut order = "last_active_mark desc, id desc";
    match kind.as_str() {
        "recent" => order = "id desc",
        "no_reply" => wh.push("replies_count = 0".into()),
        "popular" => wh.push("likes_count > 5".into()),
        "excellent" => {
            wh.push("grade = 1".into());
            order = "id desc";
        }
        _ => {}
    }
    let (o, l) = page_of(ctx.param("offset")?.as_ref(), ctx.param("limit")?.as_ref())?;
    let rows = db::q(c, &format!("select * from topics where {} order by {order} limit {} offset {o}", wh.join(" and "), limit_sql(l)), binds).await?;
    let mut list = Vec::new();
    for t in &rows {
        list.push(views::topic_json(c, me.as_ref(), Some(t), false).await?);
    }
    out(json!({ "topics": list }))
}

async fn topics_replies(ctx: &mut Ctx, c: &mut Conn) -> R<Out> {
    if ctx.method == "POST" {
        // `doorkeeper_authorize!` inside the action renders the 401 but does not stop it: the rest runs with whoever
        // the token names, and the second render ends as a 500.
        let unauthorized = match ctx.authorize(c).await {
            Ok(_) => false,
            Err(E::Unauthorized(_)) => true,
            Err(e) => return Err(e),
        };
        let topic = topic_or_404(ctx, c).await?;
        let result = create_reply_action(ctx, c, &topic).await;
        if !unauthorized {
            return result;
        }
        return Err(E::Server("AbstractController::DoubleRenderError".into()));
    }
    let topic = topic_or_404(ctx, c).await?;
    if matches!(ctx.param("limit")?, None | Some(Value::Null) | Some(Value::Bool(false))) {
        ctx.params()?.insert("limit".into(), json!(20));
    }
    let me = ctx.current_user(c).await?;
    let offset = to_i(ctx.param("offset")?.as_ref())?;
    let limit = to_i(ctx.param("limit")?.as_ref())?;
    let (o, l) = page_of(Some(&json!(offset)), Some(&json!(limit)))?;
    let rows = db::q(c, &format!("select * from replies where topic_id = $1 order by id limit {} offset {o}", limit_sql(l)), vec![db::i(id_of(&topic))]).await?;
    let mut liked: Vec<i64> = Vec::new();
    if let Some(me) = &me {
        if !rows.is_empty() {
            let ids: Vec<i32> = rows.iter().map(|r| id_of(r) as i32).collect();
            liked = db::q(c, "select target_id from actions where user_type = 'User' and user_id = $1 and action_type = 'like' and target_type = 'Reply' and target_id = any($2::int[]) order by id", vec![db::i(id_of(me)), B::Ia(ids)])
                .await?
                .iter()
                .filter_map(|r| gi(r, "target_id"))
                .collect();
        }
    }
    let mut list = Vec::new();
    for r in &rows {
        list.push(views::reply_json(c, me.as_ref(), Some(r), false).await?);
    }
    out(json!({ "replies": list, "meta": { "user_liked_reply_ids": liked } }))
}

async fn create_reply_action(ctx: &mut Ctx, c: &mut Conn, topic: &Row) -> R<Out> {
    let me = ctx.current_user(c).await?;
    ctx.requires("body", None)?;
    if !can(me.as_ref(), "create", &Subject::ReplyClass) {
        return Err(E::AccessDenied("The current user does not have permission to reply to topics.".into()));
    }
    let me = me.ok_or_else(|| E::Server("no user".into()))?;
    let reply = topics::create_reply(c, &me, topic, cast_string(ctx.param("body")?.as_ref())).await?;
    let r = views::reply_json(c, Some(&me), Some(&reply), true).await?;
    out(json!({ "reply": r, "meta": null }))
}

/// A route: methods, the pattern, its parameter names, the action (None: the controller lacks it).
pub struct Route {
    pub methods: Vec<&'static str>,
    pub pattern: Regex,
    pub keys: Vec<String>,
    pub handler: Option<H>,
}

fn route(methods: &str, path: &str, handler: Option<H>) -> Route {
    let mut keys = Vec::new();
    let key_re = Regex::new(r":(\w+)").expect("key");
    let src = key_re.replace_all(path, |c: &regex::Captures| {
        keys.push(c[1].to_string());
        "([^/.?]+)".to_string()
    });
    Route { methods: methods.split('|').map(|m| Box::leak(m.to_string().into_boxed_str()) as &'static str).collect(), pattern: Regex::new(&format!("^{src}$")).expect("route"), keys, handler }
}

fn resources(name: &str, index: Option<H>, create: Option<H>, show: Option<H>, update: Option<H>, destroy: Option<H>, members: Vec<Route>) -> Vec<Route> {
    let p = |s: &str| format!("/api/v3/{name}{s}");
    let mut v = members;
    v.push(route("GET", &p(""), index));
    v.push(route("POST", &p(""), create));
    v.push(route("GET", &p("/new"), None));
    v.push(route("GET", &p("/:id/edit"), None));
    v.push(route("GET", &p("/:id"), show));
    v.push(route("PATCH|PUT", &p("/:id"), update));
    v.push(route("DELETE", &p("/:id"), destroy));
    v
}

fn singular(name: &str, create: Option<H>, destroy: Option<H>) -> Vec<Route> {
    let p = |s: &str| format!("/api/v3/{name}{s}");
    vec![route("GET", &p("/new"), None), route("GET", &p("/edit"), None), route("POST", &p(""), create), route("GET", &p(""), None), route("PATCH|PUT", &p(""), None), route("DELETE", &p(""), destroy)]
}

fn m(method: &str, path: &str, h: H) -> Route {
    route(method, &format!("/api/v3{path}"), Some(h))
}

pub static ROUTES: LazyLock<Vec<Route>> = LazyLock::new(|| {
    let mut r = vec![m("GET", "/hello", H::Hello)];
    r.extend(singular("devices", Some(H::Devices(true)), Some(H::Devices(false))));
    r.extend(singular("likes", Some(H::Likes(true)), Some(H::Likes(false))));
    r.extend(resources("nodes", Some(H::NodesIndex), None, Some(H::NodesShow), None, None, vec![]));
    r.extend(resources("photos", None, Some(H::PhotosCreate), None, None, None, vec![]));
    r.extend(resources(
        "notifications",
        Some(H::NotificationsIndex),
        None,
        None,
        None,
        Some(H::NotificationsDestroy),
        vec![m("POST", "/notifications/read", H::NotificationsRead), m("GET", "/notifications/unread_count", H::NotificationsUnread), m("DELETE", "/notifications/all", H::NotificationsAll)],
    ));
    r.extend(resources(
        "topics",
        Some(H::TopicsIndex),
        Some(H::TopicsCreate),
        Some(H::TopicsShow),
        Some(H::TopicsUpdate),
        Some(H::TopicsDestroy),
        vec![
            m("POST", "/topics/:id", H::TopicsUpdate),
            m("GET", "/topics/:id/replies", H::TopicsReplies),
            m("POST", "/topics/:id/replies", H::TopicsReplies),
            m("POST", "/topics/:id/follow", H::TopicToggle("follow")),
            m("POST", "/topics/:id/unfollow", H::TopicToggle("unfollow")),
            m("POST", "/topics/:id/favorite", H::TopicToggle("favorite")),
            m("POST", "/topics/:id/unfavorite", H::TopicToggle("unfavorite")),
            m("POST", "/topics/:id/ban", H::TopicsBan),
            m("POST", "/topics/:id/action", H::TopicsAction),
        ],
    ));
    r.extend(resources("replies", None, None, Some(H::RepliesShow), Some(H::RepliesUpdate), Some(H::RepliesDestroy), vec![m("POST", "/replies/:id", H::RepliesUpdate)]));
    r.extend(resources(
        "users",
        Some(H::UsersIndex),
        None,
        Some(H::UsersShow),
        None,
        None,
        vec![
            m("GET", "/users/me", H::UsersMe),
            m("GET", "/users/:id/topics", H::UsersTopics),
            m("GET", "/users/:id/replies", H::UsersReplies),
            m("GET", "/users/:id/favorites", H::UsersFavorites),
            m("GET", "/users/:id/followers", H::UserList("followers")),
            m("GET", "/users/:id/following", H::UserList("following")),
            m("GET", "/users/:id/blocked", H::UserList("blocked")),
            m("POST", "/users/:id/follow", H::UserToggle("follow")),
            m("POST", "/users/:id/unfollow", H::UserToggle("unfollow")),
            m("POST", "/users/:id/block", H::UserToggle("block")),
            m("POST", "/users/:id/unblock", H::UserToggle("unblock")),
        ],
    ));
    r.push(route("GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD", "/api/v3/(.*)", Some(H::NotFound)));
    r
});
