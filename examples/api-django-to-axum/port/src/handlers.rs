//! The original's routers (`apps/accounts/api.py`, `apps/articles/api.py`, `apps/comments/api.py`). Each handler keeps
//! the order: authentication, body, lookup, permission, write, side effect, answer.

use crate::auth::{check_password, create_token, make_password, token_auth};
use crate::db::{exec, iso, one, rows, sqlstate, try_one, unique_field, Row, User};
use crate::effects;
use crate::errors::{errors, json_response, no_content, not_found, server_error, Reply, R};
use crate::ninja::{self, get, opt_nullable_str, opt_str_list, req_str, Errors, BLANK, NOT_STR};
use crate::text::{slugify, valid_email};
use crate::AppState;
use axum::body::Bytes;
use axum::extract::{RawQuery, State};
use axum::http::{HeaderMap, Uri};
use axum::response::{IntoResponse, Response};
use serde_json::{json, Map, Value};
use sqlx_postgres::PgPool;
use std::collections::{HashMap, HashSet};

fn ok(v: Value) -> R<Response> {
    Ok(json_response(200, v))
}

fn bio_or_null(s: &str) -> Value {
    if s.is_empty() { Value::Null } else { Value::from(s) }
}

/// `ProfileSchema`: `bio` and `image` print `null` for an empty value.
fn profile_out(u: &User, following: bool) -> Value {
    json!({ "username": u.username, "following": following, "bio": bio_or_null(&u.bio), "image": u.image.as_deref().map(bio_or_null).unwrap_or(Value::Null) })
}

fn user_out(u: &User, token: String) -> Value {
    json!({ "username": u.username, "email": u.email, "bio": bio_or_null(&u.bio), "image": u.image.as_deref().map(bio_or_null).unwrap_or(Value::Null), "token": token })
}

/// The path segment `n` of the request, as Django's `str` converter gives it (percent-decoded).
fn seg(uri: &Uri, n: usize) -> String {
    let raw = uri.path().split('/').nth(n).unwrap_or("");
    let b = raw.as_bytes();
    let mut out = Vec::new();
    let mut i = 0;
    while i < b.len() {
        let h = |c: Option<&u8>| c.and_then(|c| (*c as char).to_digit(16));
        if b[i] == b'%' {
            if let (Some(x), Some(y)) = (h(b.get(i + 1)), h(b.get(i + 2))) {
                out.push((x * 16 + y) as u8);
                i += 3;
                continue;
            }
        }
        out.push(b[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

// ---- query parameters (Ninja `limit: int = 20`, `offset: int = 0`, `tag: str = None`): the last of repeated values

fn query(raw: &Option<String>, name: &str) -> Option<String> {
    let mut last = None;
    for part in raw.as_deref().unwrap_or("").split('&').filter(|p| !p.is_empty()) {
        let (k, v) = part.split_once('=').unwrap_or((part, ""));
        let dec = |x: &str| seg(&format!("/{}", x.replace('+', " ")).parse::<Uri>().unwrap_or_default(), 1);
        if dec(k) == name {
            last = Some(dec(v));
        }
    }
    last
}

/// pydantic's lax `int` from a string: optional sign and digits.
fn py_int(s: &str) -> Option<i64> {
    let t = s.trim();
    let digits = t.strip_prefix(['+', '-']).unwrap_or(t);
    if digits.is_empty() || !digits.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    t.parse().ok()
}

fn int_params(raw: &Option<String>) -> R<(i64, i64)> {
    let mut e = Errors::default();
    let mut get_int = |name: &str, d: i64| match query(raw, name) {
        None => d,
        Some(v) => py_int(&v).unwrap_or_else(|| {
            e.add(name, "Input should be a valid integer, unable to parse string as an integer");
            d
        }),
    };
    let limit = get_int("limit", 20);
    let offset = get_int("offset", 0);
    e.check()?;
    Ok((limit, offset))
}

/// `queryset[offset:offset + limit]`: a negative bound is an unhandled error (500), an empty slice runs no query.
fn window(offset: i64, limit: i64) -> R<Option<(i64, i64)>> {
    let stop = offset + limit;
    if offset < 0 || stop < 0 {
        return Err(server_error());
    }
    Ok(if stop <= offset { None } else { Some((offset, limit)) })
}

// ---- accounts

async fn find_profile(db: &PgPool, username: &str) -> R<User> {
    one(db, "select * from accounts_user where username = $1", &[Value::from(username)]).await?.map(|r| User::from(&r)).ok_or_else(|| not_found("profile"))
}

async fn is_follower(db: &PgPool, profile_id: i64, user_id: Option<i64>) -> R<bool> {
    let Some(u) = user_id else { return Ok(false) };
    Ok(one(db, "select 1 from accounts_user_followers where from_user_id = $1 and to_user_id = $2", &[Value::from(profile_id), Value::from(u)]).await?.is_some())
}

pub async fn register(State(st): State<AppState>, body: Bytes) -> R<Response> {
    let user = ninja::root(&body, "user")?;
    let mut e = Errors::default();
    let email = req_str(&mut e, &user, "email", true, None);
    let password = req_str(&mut e, &user, "password", true, Some(128));
    let username = req_str(&mut e, &user, "username", true, Some(60));
    let email = match email {
        Some(m) => match valid_email(&m) {
            Some(n) => Some(n),
            None => {
                e.add("email", "is invalid");
                None
            }
        },
        None => None,
    };
    e.check()?;
    let (email, password, username) = (email.unwrap_or_default(), password.unwrap_or_default(), username.unwrap_or_default());
    let hash = make_password(&password);
    let row = try_one(
        &st.db,
        "insert into accounts_user (password, last_login, is_superuser, is_staff, is_active, date_joined, email, username, bio, image)
         values ($1, null, false, false, true, now(), $2, $3, '', null) returning *",
        &[Value::from(hash), Value::from(email), Value::from(username)],
    )
    .await;
    let row = match row {
        Ok(Some(r)) => r,
        Ok(None) => return Err(server_error()),
        Err(err) if sqlstate(&err).is_some_and(|c| c.starts_with("23")) => {
            let field = unique_field(&err).unwrap_or_else(|| "unknown".into());
            return Err(errors(409, &field, "has already been taken"));
        }
        Err(err) => return Err(err.into()),
    };
    let u = User::from(&row);
    let token = create_token(&st.db, u.id).await?;
    Ok(json_response(201, json!({ "user": user_out(&u, token) })))
}

pub async fn login(State(st): State<AppState>, body: Bytes) -> R<Response> {
    let user = ninja::root(&body, "user")?;
    let mut e = Errors::default();
    // type first, then `non_empty`, then `email_format` (after-validators in definition order)
    let mut email = req_str(&mut e, &user, "email", false, None);
    let mut password = req_str(&mut e, &user, "password", false, Some(128));
    if email.as_deref() == Some("") {
        e.add("email", BLANK);
        email = None;
    } else if let Some(m) = &email {
        match valid_email(m) {
            Some(n) => email = Some(n),
            None => {
                e.add("email", "is invalid");
                email = None;
            }
        }
    }
    if password.as_deref() == Some("") {
        e.add("password", BLANK);
        password = None;
    }
    e.check()?;
    let u = one(&st.db, "select * from accounts_user where email = $1", &[Value::from(email.unwrap_or_default())]).await?.map(|r| User::from(&r));
    match u {
        Some(u) if u.is_active && check_password(&password.unwrap_or_default(), &u.password) => {
            let token = create_token(&st.db, u.id).await?;
            ok(json!({ "user": user_out(&u, token) }))
        }
        _ => Err(errors(401, "credentials", "invalid")),
    }
}

pub async fn current_user(State(st): State<AppState>, headers: HeaderMap) -> R<Response> {
    let me = token_auth(&st.db, &headers, true).await?.expect("required");
    let token = create_token(&st.db, me.id).await?;
    ok(json!({ "user": user_out(&me, token) }))
}

/// One field of `UserInPartialUpdate` (`Email | str | None | _Empty`, `none_to_blank`): `None` absent, else the text.
fn partial(e: &mut Errors, user: &Value, field: &str) -> Option<String> {
    match get(user, field)? {
        Value::Null => Some(String::new()),
        Value::String(s) => Some(s),
        // a JSON object validates as the `_Empty` model: the same as not given
        Value::Object(_) => None,
        _ => {
            e.add("str", NOT_STR);
            e.add("none", "Input should be None");
            e.add("_Empty", "Input should be a valid dictionary or instance of _Empty");
            None
        }
    }
}

pub async fn update_user(State(st): State<AppState>, headers: HeaderMap, body: Bytes) -> R<Response> {
    let me = token_auth(&st.db, &headers, true).await?.expect("required");
    let user = ninja::root(&body, "user")?;
    let mut e = Errors::default();
    let mut email = partial(&mut e, &user, "email");
    let bio = partial(&mut e, &user, "bio");
    let image = partial(&mut e, &user, "image");
    let username = partial(&mut e, &user, "username");
    let password = partial(&mut e, &user, "password");
    if email.as_deref() == Some("") {
        e.add("email", BLANK);
    } else if let Some(m) = &email {
        match valid_email(m) {
            Some(n) => email = Some(n),
            None => e.add("email", "is invalid"),
        }
    }
    if username.as_deref() == Some("") {
        e.add("username", BLANK);
    }
    if password.as_deref() == Some("") {
        e.add("password", BLANK);
    } else if let Some(p) = &password {
        if ninja::py_len(p) < 8 {
            e.add("password", "must be at least 8 characters long");
        }
    }
    e.check()?;
    let mut changes: Vec<(&str, Value)> = Vec::new();
    for (k, v) in [("email", email), ("bio", bio), ("image", image), ("username", username)] {
        if let Some(v) = v {
            changes.push((k, Value::from(v)));
        }
    }
    if let Some(p) = password {
        changes.push(("password", Value::from(make_password(&p))));
    }
    let mut saved = me.clone();
    if !changes.is_empty() {
        // a taken email or username, or a value the column cannot hold, fails here: an unhandled error (500)
        let sets: Vec<String> = changes.iter().enumerate().map(|(i, (k, _))| format!("{k} = ${}", i + 1)).collect();
        let mut params: Vec<Value> = changes.iter().map(|(_, v)| v.clone()).collect();
        params.push(Value::from(me.id));
        let sql = format!("update accounts_user set {} where id = ${} returning *", sets.join(", "), params.len());
        saved = one(&st.db, &sql, &params).await?.map(|r| User::from(&r)).ok_or_else(server_error)?;
    }
    let token = create_token(&st.db, saved.id).await?;
    ok(json!({ "user": user_out(&saved, token) }))
}

pub async fn get_profile(State(st): State<AppState>, headers: HeaderMap, uri: Uri) -> R<Response> {
    let viewer = token_auth(&st.db, &headers, false).await?;
    let p = find_profile(&st.db, &seg(&uri, 3)).await?;
    let following = is_follower(&st.db, p.id, viewer.map(|u| u.id)).await?;
    ok(json!({ "profile": profile_out(&p, following) }))
}

pub async fn follow(State(st): State<AppState>, headers: HeaderMap, uri: Uri) -> R<Response> {
    let me = token_auth(&st.db, &headers, true).await?.expect("required");
    let p = find_profile(&st.db, &seg(&uri, 3)).await?;
    if p.id == me.id {
        return Err(Reply::Forbidden);
    }
    if is_follower(&st.db, p.id, Some(me.id)).await? {
        return Ok(json_response(409, Value::Null));
    }
    // the followed user declares the relation: `profile.followers.add(request.user)`
    exec(&st.db, "insert into accounts_user_followers (from_user_id, to_user_id) values ($1, $2)", &[Value::from(p.id), Value::from(me.id)]).await?;
    effects::author_followed(&p.email, &p.username, &me.username).await.map_err(|err| {
        eprintln!("mail: {err}");
        server_error()
    })?;
    ok(json!({ "profile": profile_out(&p, true) }))
}

pub async fn unfollow(State(st): State<AppState>, headers: HeaderMap, uri: Uri) -> R<Response> {
    let me = token_auth(&st.db, &headers, true).await?.expect("required");
    let p = find_profile(&st.db, &seg(&uri, 3)).await?;
    if p.id == me.id {
        return Err(Reply::Forbidden);
    }
    if !is_follower(&st.db, p.id, Some(me.id)).await? {
        return Ok(json_response(409, Value::Null));
    }
    exec(&st.db, "delete from accounts_user_followers where from_user_id = $1 and to_user_id = $2", &[Value::from(p.id), Value::from(me.id)]).await?;
    ok(json!({ "profile": profile_out(&p, false) }))
}

// ---- articles

/// `Article.objects.with_favorites(user)`: the row plus `num_favorites` and `is_favorite`.
fn article_sql(viewer: Option<i64>, first_param: usize) -> String {
    let fav = match viewer {
        Some(_) => format!("exists (select 1 from articles_article_favorites f where f.article_id = a.id and f.user_id = ${first_param})"),
        None => "false".into(),
    };
    format!("select a.*, (select count(*) from articles_article_favorites f where f.article_id = a.id)::int8 as num_favorites, {fav} as is_favorite from articles_article a")
}

async fn article_by(db: &PgPool, viewer: Option<i64>, col: &str, v: Value) -> R<Option<Row>> {
    let n = if viewer.is_some() { 2 } else { 1 };
    let sql = format!("{} where a.{col} = ${n}", article_sql(viewer, 1));
    let mut params = Vec::new();
    if let Some(u) = viewer {
        params.push(Value::from(u));
    }
    params.push(v);
    one(db, &sql, &params).await
}

struct Source {
    row: Row,
    slug: Option<String>,
    updated: Option<chrono::DateTime<chrono::Utc>>,
    /// values changed by an update, read instead of the row
    over: HashMap<&'static str, String>,
}

/// `ArticleOutSchema` (or the list shape, without `body`); authors, tags and `following` in three queries.
async fn articles_out(db: &PgPool, sources: &[Source], viewer: Option<i64>, listing: bool) -> R<Vec<Value>> {
    if sources.is_empty() {
        return Ok(vec![]);
    }
    let ids: Vec<Value> = sources.iter().map(|s| Value::from(s.row.i64("id"))).collect();
    let mut author_ids: Vec<i64> = sources.iter().map(|s| s.row.i64("author_id")).collect();
    author_ids.sort_unstable();
    author_ids.dedup();
    let author_param = Value::Array(author_ids.iter().map(|i| Value::from(*i)).collect());
    let authors: HashMap<i64, User> =
        rows(db, "select * from accounts_user where id = any($1)", &[author_param.clone()]).await?.iter().map(|r| (r.i64("id"), User::from(r))).collect();
    let mut tags: HashMap<i64, Vec<String>> = HashMap::new();
    for t in rows(db, "select at.article_id, t.name from articles_article_tags at join articles_tag t on t.id = at.tag_id where at.article_id = any($1)", &[Value::Array(ids)]).await? {
        tags.entry(t.i64("article_id")).or_default().push(t.str("name"));
    }
    let mut followed: HashSet<i64> = HashSet::new();
    if let Some(v) = viewer {
        for r in rows(db, "select from_user_id from accounts_user_followers where to_user_id = $1 and from_user_id = any($2)", &[Value::from(v), author_param]).await? {
            followed.insert(r.i64("from_user_id"));
        }
    }
    let mut out = Vec::new();
    for s in sources {
        let a = &s.row;
        let field = |k: &'static str| s.over.get(k).cloned().unwrap_or_else(|| a.str(k));
        let author_id = a.i64("author_id");
        let mut item = Map::new();
        item.insert("slug".into(), Value::from(s.slug.clone().unwrap_or_else(|| a.str("slug"))));
        item.insert("title".into(), Value::from(field("title")));
        item.insert("description".into(), Value::from(field("summary")));
        if !listing {
            item.insert("body".into(), Value::from(field("content")));
        }
        item.insert("createdAt".into(), iso(a.ts("created")));
        item.insert("updatedAt".into(), iso(s.updated.or_else(|| a.ts("updated"))));
        item.insert("favorited".into(), Value::Bool(a.get_bool("is_favorite")));
        item.insert("favoritesCount".into(), Value::from(a.i64("num_favorites")));
        let author = authors.get(&author_id).ok_or_else(server_error)?;
        item.insert("author".into(), profile_out(author, followed.contains(&author_id)));
        let mut t = tags.remove(&a.i64("id")).unwrap_or_default();
        t.sort();
        item.insert("tagList".into(), json!(t));
        out.push(Value::Object(item));
    }
    Ok(out)
}

fn src(row: Row) -> Source {
    Source { row, slug: None, updated: None, over: HashMap::new() }
}

async fn article_response(db: &PgPool, row: Row, viewer: Option<i64>, status: u16) -> R<Response> {
    let a = articles_out(db, &[src(row)], viewer, false).await?;
    Ok(json_response(status, json!({ "article": a[0] })))
}

/// `uuid.uuid4().hex[:8]`
fn suffix() -> String {
    let mut b = [0u8; 4];
    getrandom::fill(&mut b).expect("system random");
    b.iter().map(|x| format!("{x:02x}")).collect()
}

/// `Article.save()`: the slug is recomputed from the title on every save; a taken one gets `-` and 8 hex characters.
async fn slug_for(db: &PgPool, title: &str, article_id: Option<i64>) -> R<String> {
    let slug = slugify(title);
    let taken = match article_id {
        None => one(db, "select id from articles_article where slug = $1", &[Value::from(slug.clone())]).await?,
        Some(id) => one(db, "select id from articles_article where slug = $1 and id <> $2", &[Value::from(slug.clone()), Value::from(id)]).await?,
    };
    Ok(if taken.is_some() { format!("{slug}-{}", suffix()) } else { slug })
}

/// `Tag.objects.get_or_create(name=name)`: one autocommit select, then an insert, per tag, outside any transaction.
async fn tag_ids(db: &PgPool, names: &[String]) -> R<Vec<i64>> {
    let mut ids = Vec::new();
    for name in names {
        if let Some(r) = one(db, "select id from articles_tag where name = $1", &[Value::from(name.as_str())]).await? {
            ids.push(r.i64("id"));
            continue;
        }
        let row = match try_one(db, "insert into articles_tag (name) values ($1) returning id", &[Value::from(name.as_str())]).await {
            Ok(r) => r,
            Err(err) if sqlstate(&err).is_some_and(|c| c.starts_with("23")) => one(db, "select id from articles_tag where name = $1", &[Value::from(name.as_str())]).await?,
            Err(err) => return Err(err.into()),
        };
        ids.push(row.ok_or_else(server_error)?.i64("id"));
    }
    Ok(ids)
}

async fn set_tags(tx: &mut sqlx_postgres::PgConnection, article_id: i64, ids: &[i64]) -> Result<(), sqlx_core::Error> {
    sqlx_core::query::query("delete from articles_article_tags where article_id = $1").bind(article_id).execute(&mut *tx).await?;
    let mut seen = HashSet::new();
    for id in ids {
        if seen.insert(*id) {
            sqlx_core::query::query("insert into articles_article_tags (article_id, tag_id) values ($1, $2)").bind(article_id).bind(*id).execute(&mut *tx).await?;
        }
    }
    Ok(())
}

pub async fn favorite(State(st): State<AppState>, headers: HeaderMap, uri: Uri) -> R<Response> {
    let me = token_auth(&st.db, &headers, true).await?.expect("required");
    let a = article_by(&st.db, Some(me.id), "slug", Value::from(seg(&uri, 3))).await?.ok_or_else(|| not_found("article"))?;
    let id = a.i64("id");
    // `return 409, {...}` from a route that lists only 200 and 404 is an unhandled error in Ninja (500)
    if one(&st.db, "select 1 from articles_article_favorites where article_id = $1 and user_id = $2", &[Value::from(id), Value::from(me.id)]).await?.is_some() {
        return Err(server_error());
    }
    exec(&st.db, "insert into articles_article_favorites (article_id, user_id) values ($1, $2)", &[Value::from(id), Value::from(me.id)]).await?;
    let fresh = article_by(&st.db, Some(me.id), "id", Value::from(id)).await?.ok_or_else(server_error)?;
    article_response(&st.db, fresh, Some(me.id), 200).await
}

pub async fn unfavorite(State(st): State<AppState>, headers: HeaderMap, uri: Uri) -> R<Response> {
    let me = token_auth(&st.db, &headers, true).await?.expect("required");
    let a = article_by(&st.db, Some(me.id), "slug", Value::from(seg(&uri, 3))).await?.ok_or_else(|| not_found("article"))?;
    let id = a.i64("id");
    let removed = exec(&st.db, "delete from articles_article_favorites where article_id = $1 and user_id = $2", &[Value::from(id), Value::from(me.id)]).await?;
    if removed == 0 {
        return Err(not_found("article"));
    }
    let fresh = article_by(&st.db, Some(me.id), "id", Value::from(id)).await?.ok_or_else(server_error)?;
    article_response(&st.db, fresh, Some(me.id), 200).await
}

pub async fn feed(State(st): State<AppState>, headers: HeaderMap, RawQuery(q): RawQuery) -> R<Response> {
    let me = token_auth(&st.db, &headers, true).await?.expect("required");
    let (limit, offset) = int_params(&q)?;
    let win = window(offset, limit)?;
    let followed = "select from_user_id from accounts_user_followers where to_user_id = $1";
    let total = one(&st.db, &format!("select count(*)::int8 as n from articles_article a where a.author_id in ({followed})"), &[Value::from(me.id)]).await?.ok_or_else(server_error)?;
    let mut list = Vec::new();
    if let Some((off, lim)) = win {
        let sql = format!("{} where a.author_id in (select from_user_id from accounts_user_followers where to_user_id = $2) order by a.created desc, a.id desc limit $3 offset $4", article_sql(Some(me.id), 1));
        list = rows(&st.db, &sql, &[Value::from(me.id), Value::from(me.id), Value::from(lim), Value::from(off)]).await?;
    }
    let sources: Vec<Source> = list.into_iter().map(src).collect();
    let articles = articles_out(&st.db, &sources, Some(me.id), true).await?;
    ok(json!({ "articlesCount": total.i64("n"), "articles": articles }))
}

/// `list_articles` has no `auth=`: it never reads the token, so `favorited` and `following` are always false.
pub async fn list_articles(State(st): State<AppState>, RawQuery(q): RawQuery) -> R<Response> {
    let (limit, offset) = int_params(&q)?;
    // This route has no `auth=`: the view reads Django's lazy `request.user`, which loads the session, so
    // SessionMiddleware adds `Vary: Cookie` to whatever the view answers (a 500 too), not to ninja's 422. Rule headers.03.
    let mut r = list_articles_view(&st, &q, limit, offset).await.into_response();
    crate::patch_vary(r.headers_mut(), "Cookie");
    Ok(r)
}

async fn list_articles_view(st: &AppState, q: &Option<String>, limit: i64, offset: i64) -> R<Response> {
    let mut wh: Vec<String> = Vec::new();
    let mut params: Vec<Value> = Vec::new();
    // an empty value is no filter
    if let Some(t) = query(&q, "tag").filter(|t| !t.is_empty()) {
        params.push(Value::from(t));
        wh.push(format!("exists (select 1 from articles_article_tags at join articles_tag t on t.id = at.tag_id where at.article_id = a.id and t.name = ${})", params.len()));
    }
    if let Some(au) = query(&q, "author").filter(|t| !t.is_empty()) {
        params.push(Value::from(au));
        wh.push(format!("exists (select 1 from accounts_user u where u.id = a.author_id and u.username = ${})", params.len()));
    }
    if let Some(f) = query(&q, "favorited").filter(|t| !t.is_empty()) {
        params.push(Value::from(f));
        wh.push(format!("exists (select 1 from articles_article_favorites f join accounts_user u on u.id = f.user_id where f.article_id = a.id and u.username = ${})", params.len()));
    }
    let clause = if wh.is_empty() { String::new() } else { format!(" where {}", wh.join(" and ")) };
    let win = window(offset, limit)?;
    let total = one(&st.db, &format!("select count(*)::int8 as n from articles_article a{clause}"), &params).await?.ok_or_else(server_error)?;
    let mut list = Vec::new();
    if let Some((off, lim)) = win {
        let n = params.len();
        let sql = format!("{}{clause} order by a.created desc, a.id desc limit ${} offset ${}", article_sql(None, 0), n + 1, n + 2);
        let mut p = params.clone();
        p.push(Value::from(lim));
        p.push(Value::from(off));
        list = rows(&st.db, &sql, &p).await?;
    }
    let sources: Vec<Source> = list.into_iter().map(src).collect();
    let articles = articles_out(&st.db, &sources, None, true).await?;
    ok(json!({ "articles": articles, "articlesCount": total.i64("n") }))
}

pub async fn create_article(State(st): State<AppState>, headers: HeaderMap, body: Bytes) -> R<Response> {
    let me = token_auth(&st.db, &headers, true).await?.expect("required");
    let art = ninja::root(&body, "article")?;
    let mut e = Errors::default();
    let title = req_str(&mut e, &art, "title", false, None);
    let summary = req_str(&mut e, &art, "description", false, None);
    let content = req_str(&mut e, &art, "body", false, None);
    for (k, v) in [("title", &title), ("description", &summary), ("body", &content)] {
        if v.as_deref() == Some("") {
            e.add(k, BLANK);
        }
    }
    let tags = opt_str_list(&mut e, &art, "tagList");
    e.check()?;
    let (title, summary, content) = (title.unwrap_or_default(), summary.unwrap_or_default(), content.unwrap_or_default());
    // tags are created before, and outside, the article transaction: a failed insert leaves them behind
    let ids = match &tags {
        Some(t) => tag_ids(&st.db, t).await?,
        None => vec![],
    };
    let slug = slug_for(&st.db, &title, None).await?;
    let mut tx = st.db.begin().await?;
    let inserted = sqlx_core::query::query(
        "insert into articles_article (author_id, title, summary, content, created, updated, slug) values ($1, $2, $3, $4, now(), now(), $5) returning id",
    )
    .bind(me.id)
    .bind(&title)
    .bind(&summary)
    .bind(&content)
    .bind(&slug)
    .fetch_one(&mut *tx)
    .await;
    let id: i64 = match inserted {
        Ok(r) => {
            use sqlx_core::row::Row as _;
            r.try_get("id")?
        }
        Err(err) if sqlstate(&err).is_some_and(|c| c.starts_with("23")) => {
            let f = unique_field(&err).unwrap_or_else(|| "title".into());
            return Err(errors(409, if f == "slug" { "title" } else { &f }, "has already been taken"));
        }
        Err(err) => return Err(err.into()),
    };
    if !ids.is_empty() {
        set_tags(&mut tx, id, &ids).await?;
    }
    tx.commit().await?;
    let fresh = article_by(&st.db, Some(me.id), "id", Value::from(id)).await?.ok_or_else(server_error)?;
    effects::article_published(&fresh.str("slug"), &fresh.str("title"), &me.username).await.map_err(|err| {
        eprintln!("webhook: {err}");
        server_error()
    })?;
    article_response(&st.db, fresh, Some(me.id), 201).await
}

pub async fn get_article(State(st): State<AppState>, headers: HeaderMap, uri: Uri) -> R<Response> {
    let viewer = token_auth(&st.db, &headers, false).await?.map(|u| u.id);
    let a = article_by(&st.db, viewer, "slug", Value::from(seg(&uri, 3))).await?.ok_or_else(|| not_found("article"))?;
    article_response(&st.db, a, viewer, 200).await
}

pub async fn delete_article(State(st): State<AppState>, headers: HeaderMap, uri: Uri) -> R<Response> {
    let me = token_auth(&st.db, &headers, true).await?.expect("required");
    let a = one(&st.db, "select * from articles_article where slug = $1", &[Value::from(seg(&uri, 3))]).await?.ok_or_else(|| not_found("article"))?;
    if a.i64("author_id") != me.id {
        return Err(Reply::Forbidden);
    }
    let id = a.i64("id");
    // Django's collector deletes the dependent rows itself (the FKs have no ON DELETE CASCADE), comments included
    let mut tx = st.db.begin().await?;
    for sql in [
        "delete from comments_comment where article_id = $1",
        "delete from articles_article_tags where article_id = $1",
        "delete from articles_article_favorites where article_id = $1",
        "delete from articles_article where id = $1",
    ] {
        sqlx_core::query::query(sql).bind(id).execute(&mut *tx).await?;
    }
    tx.commit().await?;
    Ok(no_content())
}

pub async fn update_article(State(st): State<AppState>, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    let me = token_auth(&st.db, &headers, true).await?.expect("required");
    let art = ninja::root(&body, "article")?;
    let mut e = Errors::default();
    let title = opt_nullable_str(&mut e, &art, "title");
    let summary = opt_nullable_str(&mut e, &art, "description");
    let content = opt_nullable_str(&mut e, &art, "body");
    let tags = opt_str_list(&mut e, &art, "tagList");
    e.check()?;
    let a = article_by(&st.db, Some(me.id), "slug", Value::from(seg(&uri, 3))).await?.ok_or_else(|| not_found("article"))?;
    if a.i64("author_id") != me.id {
        return Err(Reply::Forbidden);
    }
    let id = a.i64("id");
    let ids = match &tags {
        Some(t) => Some(tag_ids(&st.db, t).await?),
        None => None,
    };
    // save() recomputes the slug in memory every time, but writes it only when the title is updated; a null title,
    // description or body fails in the database (NOT NULL): an unhandled error (500)
    let current_title = match &title {
        Some(t) => t.clone().unwrap_or_else(|| "None".into()),
        None => a.str("title"),
    };
    let slug_now = slug_for(&st.db, &current_title, Some(id)).await?;
    let mut changes: Vec<(&'static str, Option<String>)> = Vec::new();
    if let Some(t) = &title {
        changes.push(("title", t.clone()));
        changes.push(("slug", Some(slug_now.clone())));
    }
    if let Some(s) = &summary {
        changes.push(("summary", s.clone()));
    }
    if let Some(c) = &content {
        changes.push(("content", c.clone()));
    }
    let now = chrono::Utc::now();
    let mut sets: Vec<String> = changes.iter().enumerate().map(|(i, (k, _))| format!("{k} = ${}", i + 1)).collect();
    sets.push(format!("updated = ${}", changes.len() + 1));
    let sql = format!("update articles_article set {} where id = ${}", sets.join(", "), changes.len() + 2);
    let mut tx = st.db.begin().await?;
    let mut q = sqlx_core::query::query(&sql);
    for (_, v) in &changes {
        q = q.bind(v.clone());
    }
    q.bind(now).bind(id).execute(&mut *tx).await?;
    if let Some(ids) = &ids {
        set_tags(&mut tx, id, ids).await?;
    }
    tx.commit().await?;
    let mut over = HashMap::new();
    for (k, v) in &changes {
        if *k != "slug" {
            over.insert(*k, v.clone().unwrap_or_default());
        }
    }
    let s = Source { row: a, slug: Some(slug_now), updated: Some(now), over };
    let out = articles_out(&st.db, &[s], Some(me.id), false).await?;
    ok(json!({ "article": out[0] }))
}

pub async fn tags(State(st): State<AppState>) -> R<Response> {
    let names: Vec<String> = rows(&st.db, "select name from articles_tag order by id", &[]).await?.iter().map(|r| r.str("name")).collect();
    ok(json!({ "tags": names }))
}

// ---- comments

async fn find_article(db: &PgPool, slug: &str) -> R<Row> {
    one(db, "select * from articles_article where slug = $1", &[Value::from(slug)]).await?.ok_or_else(|| not_found("article"))
}

fn comment_out(c: &Row, author: &User, following: bool) -> Value {
    json!({ "id": c.i64("id"), "body": c.str("content"), "createdAt": iso(c.ts("created")), "updatedAt": iso(c.ts("updated")), "author": profile_out(author, following) })
}

pub async fn list_comments(State(st): State<AppState>, headers: HeaderMap, uri: Uri) -> R<Response> {
    let viewer = token_auth(&st.db, &headers, false).await?;
    let article = find_article(&st.db, &seg(&uri, 3)).await?;
    let list = rows(&st.db, "select * from comments_comment where article_id = $1 and deleted_at is null order by created desc, id desc", &[Value::from(article.i64("id"))]).await?;
    let mut authors: HashMap<i64, User> = HashMap::new();
    if !list.is_empty() {
        let ids = Value::Array(list.iter().map(|c| Value::from(c.i64("author_id"))).collect());
        authors = rows(&st.db, "select * from accounts_user where id = any($1)", &[ids]).await?.iter().map(|r| (r.i64("id"), User::from(r))).collect();
    }
    let mut followed: HashSet<i64> = HashSet::new();
    if let (Some(v), false) = (&viewer, list.is_empty()) {
        let ids = Value::Array(authors.keys().map(|i| Value::from(*i)).collect());
        for r in rows(&st.db, "select from_user_id from accounts_user_followers where to_user_id = $1 and from_user_id = any($2)", &[Value::from(v.id), ids]).await? {
            followed.insert(r.i64("from_user_id"));
        }
    }
    let mut out = Vec::new();
    for c in &list {
        let a = authors.get(&c.i64("author_id")).ok_or_else(server_error)?;
        out.push(comment_out(c, a, followed.contains(&a.id)));
    }
    ok(json!({ "comments": out }))
}

pub async fn create_comment(State(st): State<AppState>, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    let me = token_auth(&st.db, &headers, true).await?.expect("required");
    let comment = ninja::root(&body, "comment")?;
    let mut e = Errors::default();
    let text = req_str(&mut e, &comment, "body", false, None);
    if text.as_deref() == Some("") {
        e.add("body", BLANK);
    }
    e.check()?;
    let text = text.unwrap_or_default();
    let article = find_article(&st.db, &seg(&uri, 3)).await?;
    let c = one(
        &st.db,
        "insert into comments_comment (article_id, author_id, content, created, updated) values ($1, $2, $3, now(), now()) returning *",
        &[Value::from(article.i64("id")), Value::from(me.id), Value::from(text.as_str())],
    )
    .await?
    .ok_or_else(server_error)?;
    let owner = one(&st.db, "select * from accounts_user where id = $1", &[Value::from(article.i64("author_id"))]).await?.map(|r| User::from(&r)).ok_or_else(server_error)?;
    // authors are not told about their own comments
    if owner.id != me.id {
        effects::comment_posted(&owner.email, &owner.username, &me.username, &article.str("title"), &text).await.map_err(|err| {
            eprintln!("mail: {err}");
            server_error()
        })?;
    }
    // the author does not follow themselves
    Ok(json_response(201, json!({ "comment": comment_out(&c, &me, false) })))
}

pub async fn delete_comment(State(st): State<AppState>, headers: HeaderMap, uri: Uri) -> R<Response> {
    let me = token_auth(&st.db, &headers, true).await?.expect("required");
    let raw_id = seg(&uri, 5);
    let Some(cid) = py_int(&raw_id) else {
        let mut e = Errors::default();
        e.add("comment_id", "Input should be a valid integer, unable to parse string as an integer");
        e.check()?;
        unreachable!()
    };
    find_article(&st.db, &seg(&uri, 3)).await?;
    // looked up by id only, not by article, through the manager that hides deleted comments
    let c = one(&st.db, "select * from comments_comment where id = $1 and deleted_at is null", &[Value::from(cid)]).await?.ok_or_else(|| not_found("comment"))?;
    let owner = one(&st.db, "select author_id from articles_article where id = $1", &[Value::from(c.i64("article_id"))]).await?.ok_or_else(server_error)?;
    if c.i64("author_id") != me.id && owner.i64("author_id") != me.id {
        return Err(Reply::Forbidden);
    }
    // retention fixture: the row stays, `deleted_at` is stamped
    exec(&st.db, "update comments_comment set deleted_at = now() where id = $1", &[Value::from(c.i64("id"))]).await?;
    Ok(no_content())
}
