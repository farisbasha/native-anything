//! `app/views/api/v3/**/*.jbuilder`, key for key, with `json.cache!` where the original caches: the abilities and the
//! e-mail of a user sit inside the cached fragment, as in the original; a topic's `hits` and abilities are outside it.

use crate::config;
use crate::db::{self, Conn};
use crate::markdown::markdown;
use crate::models::{self, can, Subject};
use crate::rails::{fragment_get, fragment_put, gi, gs, is_null, json_time, Row, R};
use serde_json::{json, Map, Value};

pub type Obj = Map<String, Value>;

fn set(o: &mut Obj, k: &str, v: Option<Value>) {
    if let Some(v) = v.filter(|v| !v.is_null()) {
        o.insert(k.into(), v);
    }
}

pub async fn find_topic(c: &mut Conn, id: Option<i64>) -> R<Option<Row>> {
    let Some(id) = id else { return Ok(None) };
    db::one(c, "select * from topics where id = $1 and deleted_at is null", vec![db::i(id)]).await
}

pub async fn find_reply(c: &mut Conn, id: Option<i64>) -> R<Option<Row>> {
    let Some(id) = id else { return Ok(None) };
    db::one(c, "select * from replies where id = $1 and deleted_at is null", vec![db::i(id)]).await
}

/// `topic: { closed?: true }` of the ability rule: the reply's topic through the default scope.
pub async fn topic_closed(c: &mut Conn, reply: &Row) -> R<bool> {
    let t = db::one(c, "select closed_at from topics where id = $1 and deleted_at is null", vec![db::B::I(gi(reply, "topic_id"))]).await?;
    Ok(t.is_some_and(|t| !is_null(&t, "closed_at")))
}

/// `_abilities.json.jbuilder`
async fn abilities(c: &mut Conn, me: Option<&Row>, kind: &str, record: &Row) -> R<Value> {
    let mut o = Obj::new();
    match kind {
        "Topic" => {
            let s = Subject::Topic(record);
            for a in ["update", "destroy", "ban", "normal", "excellent", "unexcellent", "close", "open"] {
                o.insert(a.into(), Value::Bool(can(me, a, &s)));
            }
        }
        "Reply" => {
            let closed = topic_closed(c, record).await?;
            let s = Subject::Reply(record, closed);
            o.insert("update".into(), Value::Bool(can(me, "update", &s)));
            o.insert("destroy".into(), Value::Bool(can(me, "destroy", &s)));
        }
        _ => {
            o.insert("update".into(), Value::Bool(can(me, "update", &Subject::User)));
            o.insert("destroy".into(), Value::Bool(can(me, "destroy", &Subject::User)));
        }
    }
    Ok(Value::Object(o))
}

pub async fn favorites_count(c: &mut Conn, user_id: i64) -> R<i64> {
    Ok(db::one(c, "select count(*)::int as n from actions where action_type = 'favorite' and target_type = 'Topic' and user_type = 'User' and user_id = $1", vec![db::i(user_id)])
        .await?
        .and_then(|r| gi(&r, "n"))
        .unwrap_or(0))
}

/// `User#letter_avatar_url`: the first letter or digit of the login.
fn letter_avatar_url(user: &Row) -> Value {
    let Some(login) = gs(user, "login") else { return Value::Null };
    let ch = login.chars().find(|c| c.is_ascii_alphanumeric()).map(|c| c.to_ascii_lowercase().to_string()).unwrap_or_else(|| "-".into());
    Value::String(format!("{}/system/letter_avatars/{ch}.png", config::base_url()))
}

/// `_user.json.jbuilder`
pub async fn user_json(c: &mut Conn, me: Option<&Row>, user: Option<&Row>, detail: bool) -> R<Option<Value>> {
    let Some(user) = user else { return Ok(None) };
    let id = gi(user, "id").unwrap_or(0);
    let flags = if detail { "detail" } else { "" };
    let (version, hit) = fragment_get("v1.1/user", id, flags, user.get("updated_at"));
    if let Some(v) = hit {
        return Ok(Some(v));
    }
    let mut o = Obj::new();
    o.insert("id".into(), json!(id));
    o.insert("login".into(), user.get("login").cloned().unwrap_or(Value::Null));
    o.insert("name".into(), user.get("name").cloned().unwrap_or(Value::Null));
    o.insert("avatar_url".into(), if is_null(user, "avatar") { letter_avatar_url(user) } else { Value::Null });
    if detail {
        for k in ["location", "company", "twitter", "website", "tagline", "github"] {
            o.insert(k.into(), user.get(k).cloned().unwrap_or(Value::Null));
        }
        o.insert("created_at".into(), json_time(user.get("created_at")));
        for k in ["topics_count", "replies_count", "following_count", "followers_count"] {
            o.insert(k.into(), user.get(k).cloned().unwrap_or(Value::Null));
        }
        o.insert("favorites_count".into(), json!(favorites_count(c, id).await?));
        let level = models::level(user);
        o.insert("level".into(), json!(level));
        o.insert("level_name".into(), models::level_name(&level));
        let own = me.is_some_and(|m| gi(m, "id") == Some(id));
        let public = user.get("email_public") == Some(&Value::Bool(true));
        o.insert("email".into(), if own || public { user.get("email").cloned().unwrap_or(Value::Null) } else { json!("") });
        o.insert("bio".into(), json!(""));
    }
    o.insert("abilities".into(), abilities(c, me, "User", user).await?);
    let v = Value::Object(o);
    fragment_put("v1.1/user", id, flags, version, &v);
    Ok(Some(v))
}

async fn user_of(c: &mut Conn, id: Option<i64>) -> R<Option<Row>> {
    match id {
        Some(id) => models::find_user_by_id(c, id).await,
        None => Ok(None),
    }
}

pub fn grade_name(g: Option<i64>) -> Value {
    match g {
        Some(-1) => json!("ban"),
        Some(0) => json!("normal"),
        Some(1) => json!("excellent"),
        _ => Value::Null,
    }
}

/// `_topic.json.jbuilder` (`detail` adds body and body_html)
pub async fn topic_json(c: &mut Conn, me: Option<&Row>, topic: Option<&Row>, detail: bool) -> R<Option<Value>> {
    let Some(topic) = topic else { return Ok(None) };
    let id = gi(topic, "id").unwrap_or(0);
    let flags = if detail { "detail" } else { "" };
    let (version, hit) = fragment_get("v1.1/topic", id, flags, topic.get("updated_at"));
    let mut o = match hit {
        Some(Value::Object(o)) => o,
        _ => {
            let node_name = db::one(c, "select name from nodes where id = $1", vec![db::B::I(gi(topic, "node_id"))]).await?.and_then(|r| r.get("name").cloned()).unwrap_or(Value::Null);
            let mut o = Obj::new();
            o.insert("id".into(), json!(id));
            o.insert("title".into(), topic.get("title").cloned().unwrap_or(Value::Null));
            o.insert("created_at".into(), json_time(topic.get("created_at")));
            o.insert("updated_at".into(), json_time(topic.get("updated_at")));
            o.insert("replied_at".into(), json_time(topic.get("replied_at")));
            o.insert("replies_count".into(), topic.get("replies_count").cloned().unwrap_or(Value::Null));
            o.insert("node_id".into(), topic.get("node_id").cloned().unwrap_or(Value::Null));
            o.insert("node_name".into(), node_name);
            o.insert("last_reply_user_id".into(), topic.get("last_reply_user_id").cloned().unwrap_or(Value::Null));
            o.insert("last_reply_user_login".into(), topic.get("last_reply_user_login").cloned().unwrap_or(Value::Null));
            o.insert("grade".into(), grade_name(gi(topic, "grade")));
            o.insert("likes_count".into(), topic.get("likes_count").cloned().unwrap_or(Value::Null));
            o.insert("suggested_at".into(), json_time(topic.get("suggested_at")));
            o.insert("closed_at".into(), json_time(topic.get("closed_at")));
            o.insert("deleted".into(), json!(!is_null(topic, "deleted_at")));
            let u = user_of(c, gi(topic, "user_id")).await?;
            let uj = user_json(c, me, u.as_ref(), false).await?;
            set(&mut o, "user", uj);
            o.insert("excellent".into(), json!(if gi(topic, "grade") == Some(1) { 1 } else { 0 }));
            if detail {
                o.insert("body".into(), topic.get("body").cloned().unwrap_or(Value::Null));
                o.insert("body_html".into(), markdown(topic.get("body").and_then(|v| v.as_str())).map(Value::String).unwrap_or(Value::Null));
            }
            fragment_put("v1.1/topic", id, flags, version, &Value::Object(o.clone()));
            o
        }
    };
    o.insert("hits".into(), json!(0));
    o.insert("abilities".into(), abilities(c, me, "Topic", topic).await?);
    Ok(Some(Value::Object(o)))
}

/// `_reply.json.jbuilder`
pub async fn reply_json(c: &mut Conn, me: Option<&Row>, reply: Option<&Row>, detail: bool) -> R<Option<Value>> {
    let Some(reply) = reply else { return Ok(None) };
    let id = gi(reply, "id").unwrap_or(0);
    let flags = if detail { "detail" } else { "" };
    let (version, hit) = fragment_get("v1.2/reply", id, flags, reply.get("updated_at"));
    let mut o = match hit {
        Some(Value::Object(o)) => o,
        _ => {
            let mut o = Obj::new();
            o.insert("id".into(), json!(id));
            o.insert("body_html".into(), markdown(reply.get("body").and_then(|v| v.as_str())).map(Value::String).unwrap_or(Value::Null));
            o.insert("body".into(), reply.get("body").cloned().unwrap_or(Value::Null));
            o.insert("topic_id".into(), reply.get("topic_id").cloned().unwrap_or(Value::Null));
            o.insert("created_at".into(), json_time(reply.get("created_at")));
            o.insert("updated_at".into(), json_time(reply.get("updated_at")));
            o.insert("likes_count".into(), reply.get("likes_count").cloned().unwrap_or(Value::Null));
            o.insert("action".into(), reply.get("action").cloned().unwrap_or(Value::Null));
            o.insert("target_type".into(), reply.get("target_type").cloned().unwrap_or(Value::Null));
            o.insert("deleted".into(), json!(!is_null(reply, "deleted_at")));
            let u = user_of(c, gi(reply, "user_id")).await?;
            let uj = user_json(c, me, u.as_ref(), false).await?;
            set(&mut o, "user", uj);
            if detail {
                let t = find_topic(c, gi(reply, "topic_id")).await?;
                o.insert("topic_title".into(), t.and_then(|t| t.get("title").cloned()).unwrap_or(Value::Null));
            }
            fragment_put("v1.2/reply", id, flags, version, &Value::Object(o.clone()));
            o
        }
    };
    if gs(reply, "action").as_deref() == Some("mention") {
        let target = gs(reply, "target_id").and_then(|s| s.parse::<i64>().ok());
        let topic = if gs(reply, "target_type").as_deref() == Some("Topic") {
            find_topic(c, target).await?
        } else {
            match find_reply(c, target).await? {
                Some(r) => find_topic(c, gi(&r, "topic_id")).await?,
                None => None,
            }
        };
        let tj = Box::pin(topic_json(c, me, topic.as_ref(), false)).await?;
        set(&mut o, "mention_topic", tj);
    }
    o.insert("abilities".into(), abilities(c, me, "Reply", reply).await?);
    Ok(Some(Value::Object(o)))
}

/// `_node.json.jbuilder`
pub fn node_json(node: &Row) -> Value {
    let id = gi(node, "id").unwrap_or(0);
    let (version, hit) = fragment_get("v2/node", id, "", node.get("updated_at"));
    if let Some(v) = hit {
        return v;
    }
    let v = json!({
        "id": id, "name": node.get("name"), "topics_count": node.get("topics_count"), "summary": node.get("summary"),
        "sort": node.get("sort"), "updated_at": json_time(node.get("updated_at")), "section_id": 1, "section_name": "Nodes",
    });
    fragment_put("v2/node", id, "", version, &v);
    v
}

/// `"topic_reply".classify`
fn classify(s: &str) -> String {
    s.split('_').map(|w| {
        let mut c = w.chars();
        c.next().map(|f| f.to_uppercase().collect::<String>() + c.as_str()).unwrap_or_default()
    }).collect()
}

/// `_notification.json.jbuilder`
pub async fn notification_json(c: &mut Conn, me: Option<&Row>, n: &Row) -> R<Value> {
    let id = gi(n, "id").unwrap_or(0);
    let (version, hit) = fragment_get("v2/notification", id, "", n.get("updated_at"));
    if let Some(v) = hit {
        return Ok(v);
    }
    let kind = gs(n, "notify_type").unwrap_or_default();
    let ttype = gs(n, "target_type");
    let stype = gs(n, "second_target_type");
    let mut o = Obj::new();
    o.insert("id".into(), json!(id));
    o.insert("created_at".into(), json_time(n.get("created_at")));
    o.insert("updated_at".into(), json_time(n.get("updated_at")));
    o.insert("type".into(), json!(classify(&kind)));
    o.insert("read".into(), json!(!is_null(n, "read_at")));
    let actor = user_of(c, gi(n, "actor_id")).await?;
    let aj = user_json(c, me, actor.as_ref(), false).await?;
    set(&mut o, "actor", aj);
    let target = match ttype.as_deref() {
        Some("Topic") => find_topic(c, gi(n, "target_id")).await?,
        Some("Reply") => find_reply(c, gi(n, "target_id")).await?,
        _ => None,
    };
    let second = match stype.as_deref() {
        Some("Topic") => find_topic(c, gi(n, "second_target_id")).await?,
        Some("Node") => db::one(c, "select * from nodes where id = $1", vec![db::B::I(gi(n, "second_target_id"))]).await?,
        _ => None,
    };
    if kind != "mention" {
        o.insert("mention_type".into(), Value::Null);
        o.insert("mention".into(), Value::Null);
    } else {
        o.insert("mention_type".into(), ttype.clone().map(Value::String).unwrap_or(Value::Null));
        let m = match ttype.as_deref() {
            Some("Topic") => topic_json(c, me, target.as_ref(), false).await?,
            Some("Reply") => reply_json(c, me, target.as_ref(), false).await?,
            _ => None,
        };
        set(&mut o, "mention", m);
    }
    let topic = match kind.as_str() {
        "topic" | "node_changed" => topic_json(c, me, target.as_ref(), false).await?,
        "topic_reply" => topic_json(c, me, second.as_ref(), false).await?,
        "mention" => match ttype.as_deref() {
            Some("Topic") => topic_json(c, me, target.as_ref(), false).await?,
            Some("Reply") => topic_json(c, me, second.as_ref(), false).await?,
            _ => None,
        },
        _ => None,
    };
    set(&mut o, "topic", topic);
    if kind == "topic_reply" {
        let r = reply_json(c, me, target.as_ref(), false).await?;
        set(&mut o, "reply", r);
    }
    if kind == "node_changed" {
        if let Some(node) = &second {
            o.insert("node".into(), node_json(node));
        }
    }
    let v = Value::Object(o);
    fragment_put("v2/notification", id, "", version, &v);
    Ok(v)
}
