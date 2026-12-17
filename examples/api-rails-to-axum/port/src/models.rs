//! The parts of `app/models` the API leans on: users and their states, the CanCan `Ability`, and the action_store
//! `actions` (follow, like, favorite, block) with the counter columns they reset.

use crate::config;
use crate::db::{self, Conn, B};
use crate::rails::{gi, gs, Row, R};
use regex::Regex;
use serde_json::Value;
use std::sync::LazyLock;

pub const MEMBER: i64 = 1;
pub const VIP: i64 = 3;
pub const HR: i64 = 4;
pub const MAINTAINER: i64 = 90;
pub const ADMIN: i64 = 99;

pub fn state_name(n: i64) -> String {
    match n {
        -1 => "deleted",
        1 => "member",
        2 => "blocked",
        3 => "vip",
        4 => "hr",
        90 => "maintainer",
        99 => "admin",
        _ => return n.to_string(),
    }
    .into()
}

pub static LOGIN_FORMAT: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^[A-Za-z0-9\-_.]+$").expect("login"));

pub async fn find_user_by_id(c: &mut Conn, id: i64) -> R<Option<Row>> {
    db::one(c, "select * from users where id = $1", vec![db::i(id)]).await
}

/// `User.find_by_login`: the exact login, then any case; nothing unless the slug has a login's characters.
pub async fn find_user_by_login(c: &mut Conn, slug: &str) -> R<Option<Row>> {
    if !LOGIN_FORMAT.is_match(slug) {
        return Ok(None);
    }
    if let Some(u) = db::one(c, "select * from users where login = $1 limit 1", vec![db::s(slug)]).await? {
        return Ok(Some(u));
    }
    db::one(c, "select * from users where lower(login) = $1 limit 1", vec![db::s(&slug.to_lowercase())]).await
}

pub fn state(u: &Row) -> i64 {
    gi(u, "state").unwrap_or(MEMBER)
}

pub fn is_admin(u: &Row) -> bool {
    state(u) == ADMIN || gs(u, "email").is_some_and(|e| config::admin_emails().contains(&e))
}

/// `User#newbie?` with the default `newbie_limit_time` of 0: never.
pub fn is_newbie(_u: &Row) -> bool {
    false
}

pub fn level(u: &Row) -> String {
    if is_newbie(u) { "newbie".into() } else { state_name(state(u)) }
}

pub fn level_name(level: &str) -> Value {
    match level {
        "deleted" => "Deleted",
        "newbie" => "Newbi",
        "member" => "Member",
        "blocked" => "Banned",
        "vip" => "VIP",
        "hr" => "HR",
        "maintainer" => "Maintainer",
        "admin" => "Admin",
        _ => return Value::Null,
    }
    .into()
}

/// The subjects the API asks the ability about.
pub enum Subject<'a> {
    Topic(&'a Row),
    TopicClass,
    Reply(&'a Row, bool),
    ReplyClass,
    User,
}

#[derive(PartialEq)]
enum Role {
    Anonymous,
    Admin,
    Member,
    Vip,
    Maintainer,
}

/// `Ability#initialize`: admin, member and hr, vip, maintainer; blocked, deleted or no user is anonymous.
fn role(u: Option<&Row>) -> Role {
    let Some(u) = u else { return Role::Anonymous };
    if is_admin(u) {
        return Role::Admin;
    }
    match state(u) {
        MEMBER | HR => Role::Member,
        VIP => Role::Vip,
        MAINTAINER => Role::Maintainer,
        _ => Role::Anonymous,
    }
}

/// `can?(action, subject)` with the original's rules; the later rule wins.
pub fn can(u: Option<&Row>, action: &str, s: &Subject) -> bool {
    let r = role(u);
    if r == Role::Admin {
        return true;
    }
    let read_like = ["read", "feed", "node", "favorite", "unfavorite", "follow", "unfollow"];
    if r == Role::Anonymous {
        return match s {
            Subject::TopicClass | Subject::Topic(_) => ["read", "feed", "node"].contains(&action),
            Subject::Reply(..) => ["read", "reply_to"].contains(&action),
            _ => false,
        };
    }
    let me = u.expect("user");
    match s {
        Subject::TopicClass => r == Role::Maintainer || if action == "create" { !is_newbie(me) } else { read_like.contains(&action) },
        Subject::Topic(t) => {
            if r == Role::Maintainer {
                return true;
            }
            if read_like.contains(&action) {
                return true;
            }
            let mine = gi(t, "user_id") == gi(me, "id");
            match action {
                "update" | "open" | "close" => mine,
                "change_node" => mine && t.get("lock_node") == Some(&Value::Bool(false)),
                "destroy" => mine && gi(t, "replies_count") == Some(0),
                "create" => !is_newbie(me),
                _ => false,
            }
        }
        Subject::ReplyClass => r == Role::Maintainer || action == "create" || ["read", "reply_to", "update", "destroy"].contains(&action),
        Subject::Reply(reply, closed) => {
            if r == Role::Maintainer {
                return true;
            }
            if ["create", "update", "destroy"].contains(&action) {
                if *closed {
                    return false;
                }
                if action == "create" {
                    return true;
                }
                return gi(reply, "user_id") == gi(me, "id");
            }
            ["read", "reply_to"].contains(&action)
        }
        Subject::User => false,
    }
}

pub async fn find_action(c: &mut Conn, user_id: i64, kind: &str, target: &str, target_id: i64) -> R<Option<Row>> {
    db::one(
        c,
        "select * from actions where user_type = $1 and user_id = $2 and action_type = $3 and target_type = $4 and target_id = $5 limit 1",
        vec![db::s("User"), db::i(user_id), db::s(kind), db::s(target), db::i(target_id)],
    )
    .await
}

pub async fn action_target_ids(c: &mut Conn, user_id: i64, kind: &str, target: &str) -> R<Vec<i64>> {
    Ok(db::q(
        c,
        "select target_id from actions where user_type = $1 and user_id = $2 and action_type = $3 and target_type = $4 order by id",
        vec![db::s("User"), db::i(user_id), db::s(kind), db::s(target)],
    )
    .await?
    .iter()
    .filter_map(|r| gi(r, "target_id"))
    .collect())
}

/// An action_store definition: the type, the target, and the counter columns it keeps.
pub struct ActionDef {
    pub kind: &'static str,
    pub target: &'static str,
    pub counter: Option<&'static str>,
    pub user_counter: Option<&'static str>,
}

pub const FOLLOW_TOPIC: ActionDef = ActionDef { kind: "follow", target: "Topic", counter: None, user_counter: None };
pub const FOLLOW_USER: ActionDef = ActionDef { kind: "follow", target: "User", counter: Some("followers_count"), user_counter: Some("following_count") };
pub const LIKE_TOPIC: ActionDef = ActionDef { kind: "like", target: "Topic", counter: Some("likes_count"), user_counter: None };
pub const LIKE_REPLY: ActionDef = ActionDef { kind: "like", target: "Reply", counter: Some("likes_count"), user_counter: None };
pub const BLOCK_USER: ActionDef = ActionDef { kind: "block", target: "User", counter: None, user_counter: None };
pub const FAVORITE_TOPIC: ActionDef = ActionDef { kind: "favorite", target: "Topic", counter: None, user_counter: None };

fn table(target: &str) -> &'static str {
    match target {
        "Topic" => "topics",
        "Reply" => "replies",
        _ => "users",
    }
}

/// `update_attribute(column, value)`: nothing when the value is the same, otherwise the column and `updated_at`.
async fn update_attribute(c: &mut Conn, table: &str, id: i64, column: &str, value: i64) -> R<()> {
    let sql = format!("update {table} set {column} = $1, updated_at = $2 where id = $3 and {column} is distinct from $1");
    db::q(c, &sql, vec![B::I(Some(value)), B::T(db::now()), db::i(id)]).await?;
    Ok(())
}

/// `reset_counter_cache`: count again, store it, only when the target still exists (Topic and Reply are soft deleted).
async fn reset_counters(c: &mut Conn, d: &ActionDef, target_id: i64, user_id: i64) -> R<()> {
    let t = table(d.target);
    if let Some(col) = d.counter {
        let live = if d.target == "User" { "" } else { " and deleted_at is null" };
        if db::one(c, &format!("select 1 as x from {t} where id = $1{live}"), vec![db::i(target_id)]).await?.is_some() {
            let n = db::one(c, "select count(*)::int as n from actions where action_type = $1 and target_type = $2 and target_id = $3", vec![db::s(d.kind), db::s(d.target), db::i(target_id)])
                .await?
                .and_then(|r| gi(&r, "n"))
                .unwrap_or(0);
            update_attribute(c, t, target_id, col, n).await?;
        }
    }
    if let Some(col) = d.user_counter {
        let n = db::one(
            c,
            "select count(*)::int as n from actions where action_type = $1 and target_type = $2 and user_type = $3 and user_id = $4",
            vec![db::s(d.kind), db::s(d.target), db::s("User"), db::i(user_id)],
        )
        .await?
        .and_then(|r| gi(&r, "n"))
        .unwrap_or(0);
        update_attribute(c, "users", user_id, col, n).await?;
    }
    Ok(())
}

pub async fn create_action(c: &mut Conn, d: &ActionDef, user_id: i64, target_id: i64) -> R<()> {
    if find_action(c, user_id, d.kind, d.target, target_id).await?.is_none() {
        let t = db::now();
        db::q(
            c,
            "insert into actions (action_type, target_type, target_id, user_type, user_id, created_at, updated_at) values ($1, $2, $3, $4, $5, $6, $6)",
            vec![db::s(d.kind), db::s(d.target), db::i(target_id), db::s("User"), db::i(user_id), B::T(t)],
        )
        .await?;
    }
    reset_counters(c, d, target_id, user_id).await
}

pub async fn destroy_action(c: &mut Conn, d: &ActionDef, user_id: i64, target_id: i64) -> R<()> {
    let Some(a) = find_action(c, user_id, d.kind, d.target, target_id).await? else { return Ok(()) };
    db::q(c, "delete from actions where id = $1", vec![B::I(gi(&a, "id"))]).await?;
    reset_counters(c, d, target_id, user_id).await
}
