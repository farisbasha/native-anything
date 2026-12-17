//! The original's controllers (`api/*Api.java`), command services and read services, in their order of checks:
//! body reading and Bean Validation, lookup, permission, write, read back, answer.

use crate::db::{self, find_user, group_articles, in_list, ArticleData, Profile, User, SELECT_ARTICLE_DATA, SELECT_COMMENT};
use crate::java::{is_email, java_hash_set_order, looks_like_bcrypt, parse_spring_int, to_slug};
use crate::spring::{bad_request, blank, json, read_bean, s, segment, token_of, to_token, Bean, Fail, FieldErrors, FieldType::*, Principal, R};
use crate::AppState;
use axum::body::Bytes;
use axum::extract::{RawQuery, State};
use axum::http::request::Parts;
use axum::http::{HeaderMap, Method, StatusCode};
use axum::response::{IntoResponse, Response};
use serde_json::{json, Value};
use sqlx_core::row::Row;
use sqlx_sqlite::SqlitePool;

const DEFAULT_IMAGE: &str = "https://static.productionready.io/images/smiley-cyrus.jpg";

fn ok(v: Value) -> R<Response> {
    Ok(json(StatusCode::OK, v))
}

fn me(p: &Principal) -> &User {
    p.0.as_ref().expect("the security filter lets only authenticated requests reach this route")
}

fn not_found() -> Fail {
    Fail::Boot(404)
}
fn forbidden() -> Fail {
    Fail::Boot(403)
}

/// Epoch milliseconds, strictly increasing: the original is slow enough that two writes never share a millisecond,
/// a Rust port is not, and lists order by `created_at` (a tie reorders them).
fn now_ms() -> i64 {
    use std::sync::atomic::{AtomicI64, Ordering};
    static LAST: AtomicI64 = AtomicI64::new(0);
    let now = chrono::Utc::now().timestamp_millis();
    let mut prev = LAST.load(Ordering::SeqCst);
    loop {
        let next = now.max(prev + 1);
        match LAST.compare_exchange(prev, next, Ordering::SeqCst, Ordering::SeqCst) {
            Ok(_) => return next,
            Err(p) => prev = p,
        }
    }
}

fn uuid() -> String {
    uuid::Uuid::new_v4().to_string()
}

// ---- read services

async fn user_data(db: &SqlitePool, id: &str) -> R<User> {
    find_user(db, "id", Some(id)).await?.ok_or(Fail::Boot(500))
}

async fn is_following(db: &SqlitePool, user: &str, other: Option<&str>) -> R<bool> {
    let n: i64 = sqlx_core::query::query("select count(1) c from follows where user_id = ? and follow_id = ?")
        .bind(user)
        .bind(other)
        .fetch_one(db)
        .await?
        .try_get("c")?;
    Ok(n != 0)
}

async fn find_profile(db: &SqlitePool, username: &str, current: Option<&User>) -> R<Option<Profile>> {
    let Some(u) = find_user(db, "username", Some(username)).await? else { return Ok(None) };
    let following = match current {
        Some(c) => is_following(db, &c.id, Some(&u.id)).await?,
        None => false,
    };
    Ok(Some(Profile { id: Some(u.id), username: u.username, bio: u.bio, image: u.image, following }))
}

/// `findById` / `findBySlug` of ArticleQueryService, then `fillExtraInfo` for one article (only with a user: an
/// anonymous reader gets `favoritesCount: 0` whatever the real count is).
async fn article_where(db: &SqlitePool, col: &str, v: &str, user: Option<&User>) -> R<Option<ArticleData>> {
    let rows = sqlx_core::query::query(&format!("{SELECT_ARTICLE_DATA} where A.{col} = ?")).bind(v).fetch_all(db).await?;
    let Some(mut a) = group_articles(&rows)?.into_iter().next() else { return Ok(None) };
    if let Some(u) = user {
        let fav: i64 = sqlx_core::query::query("select count(1) c from article_favorites where user_id = ? and article_id = ?")
            .bind(&u.id)
            .bind(&a.id)
            .fetch_one(db)
            .await?
            .try_get("c")?;
        a.favorited = fav != 0;
        a.favorites_count = sqlx_core::query::query("select count(1) c from article_favorites where article_id = ?")
            .bind(&a.id)
            .fetch_one(db)
            .await?
            .try_get("c")?;
        a.profile.following = is_following(db, &u.id, a.profile.id.as_deref()).await?;
    }
    Ok(Some(a))
}

async fn following_authors(db: &SqlitePool, user: &str, ids: &[String]) -> R<Vec<String>> {
    let sql = format!("select F.follow_id f from follows F where F.follow_id in {} and F.user_id = ?", in_list(ids.len()));
    let mut q = sqlx_core::query::query(&sql);
    for i in ids {
        q = q.bind(i);
    }
    let rows = q.bind(user).fetch_all(db).await?;
    rows.iter().map(|r| Ok(r.try_get::<String, _>("f")?)).collect()
}

/// `fillExtraInfo(list)`.
async fn fill_many(db: &SqlitePool, articles: &mut [ArticleData], current: Option<&User>) -> R<()> {
    let ids: Vec<String> = articles.iter().map(|a| a.id.clone()).collect();
    let sql = format!(
        "select A.id id, count(AF.user_id) as favoriteCount from articles A
         left join article_favorites AF on A.id = AF.article_id where id in {} group by A.id",
        in_list(ids.len())
    );
    let mut q = sqlx_core::query::query(&sql);
    for i in &ids {
        q = q.bind(i);
    }
    for r in q.fetch_all(db).await? {
        let id: String = r.try_get("id")?;
        let n: i64 = r.try_get("favoriteCount")?;
        if let Some(a) = articles.iter_mut().find(|a| a.id == id) {
            a.favorites_count = n;
        }
    }
    let Some(u) = current else { return Ok(()) };
    let sql = format!(
        "select A.id id from articles A left join article_favorites AF on A.id = AF.article_id
         where id in {} and AF.user_id = ?",
        in_list(ids.len())
    );
    let mut q = sqlx_core::query::query(&sql);
    for i in &ids {
        q = q.bind(i);
    }
    let fav: Vec<String> = q.bind(&u.id).fetch_all(db).await?.iter().map(|r| r.try_get("id")).collect::<Result<_, _>>()?;
    let authors: Vec<String> = articles.iter().filter_map(|a| a.profile.id.clone()).collect();
    let following = following_authors(db, &u.id, &authors).await?;
    for a in articles.iter_mut() {
        if fav.contains(&a.id) {
            a.favorited = true;
        }
        if a.profile.id.as_ref().is_some_and(|p| following.contains(p)) {
            a.profile.following = true;
        }
    }
    Ok(())
}

// ---- query parameters

/// `@RequestParam String`: a repeated parameter is joined with commas.
fn query(raw: &Option<String>, name: &str) -> Option<String> {
    let vals = query_all(raw, name);
    if vals.is_empty() { None } else { Some(vals.join(",")) }
}

fn decode_lossy(s: &str) -> String {
    let b = s.as_bytes();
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

/// The values of a query parameter, decoded, in order.
fn query_all(raw: &Option<String>, name: &str) -> Vec<String> {
    let mut vals: Vec<String> = Vec::new();
    for part in raw.as_deref().unwrap_or("").split('&').filter(|p| !p.is_empty()) {
        let (k, v) = part.split_once('=').unwrap_or((part, ""));
        let dec = |x: &str| decode_lossy(&x.replace('+', " "));
        if dec(k) == name {
            vals.push(dec(v));
        }
    }
    vals
}

/// `@RequestParam(defaultValue) int`: Spring converts the first of repeated values; empty is the default; anything it
/// cannot convert is a 400 with no body.
fn int_param(raw: &Option<String>, name: &str, fallback: i32) -> R<i32> {
    match query_all(raw, name).into_iter().next() {
        None => Ok(fallback),
        Some(v) if v.is_empty() => Ok(fallback),
        Some(v) => parse_spring_int(&v).ok_or_else(bad_request),
    }
}

/// `new Page(offset, limit)`.
fn page(offset: i32, limit: i32) -> (i64, i64) {
    let o = if offset > 0 { offset } else { 0 };
    let l = if limit > 100 { 100 } else if limit > 0 { limit } else { 20 };
    (o as i64, l as i64)
}

// ---- UsersApi

async fn user_answer(db: &SqlitePool, id: &str, token: Option<String>) -> R<Response> {
    let d = user_data(db, id).await?;
    ok(json!({ "user": { "email": d.email, "username": d.username, "bio": d.bio, "image": d.image, "token": token } }))
}

pub async fn register(State(st): State<AppState>, method: Method, headers: HeaderMap, body: Bytes) -> R<Response> {
    let b = read_bean(&method, &headers, &body, "user", &[("email", Str), ("username", Str), ("password", Str)])?;
    let (email, username, password) = (s(&b, "email"), s(&b, "username"), s(&b, "password"));
    let mut e = FieldErrors::default();
    if blank(email.as_deref()) {
        e.add("email", "can't be empty");
    }
    if !is_email(email.as_deref()) {
        e.add("email", "should be an email");
    }
    if email.as_deref().is_some_and(|x| !x.is_empty()) && find_user(&st.db, "email", email.as_deref()).await?.is_some() {
        e.add("email", "duplicated email");
    }
    if blank(username.as_deref()) {
        e.add("username", "can't be empty");
    }
    if username.as_deref().is_some_and(|x| !x.is_empty()) && find_user(&st.db, "username", username.as_deref()).await?.is_some() {
        e.add("username", "duplicated username");
    }
    if blank(password.as_deref()) {
        e.add("password", "can't be empty");
    }
    e.check()?;
    let id = uuid();
    // Spring Security's BCryptPasswordEncoder writes the $2a$ prefix, cost 10
    let hash = bcrypt::hash_with_result(password.unwrap_or_default(), 10)
        .map_err(|_| Fail::Boot(500))?
        .format_for_version(bcrypt::Version::TwoA);
    sqlx_core::query::query("insert into users (id, username, email, password, bio, image) values(?, ?, ?, ?, ?, ?)")
        .bind(&id)
        .bind(&username)
        .bind(&email)
        .bind(&hash)
        .bind("")
        .bind(DEFAULT_IMAGE)
        .execute(&st.db)
        .await?;
    let r = user_answer(&st.db, &id, Some(to_token(&id))).await?;
    Ok((StatusCode::CREATED, r).into_response())
}

pub async fn login(State(st): State<AppState>, method: Method, headers: HeaderMap, body: Bytes) -> R<Response> {
    let b = read_bean(&method, &headers, &body, "user", &[("email", Str), ("password", Str)])?;
    let (email, password) = (s(&b, "email"), s(&b, "password"));
    let mut e = FieldErrors::default();
    if blank(email.as_deref()) {
        e.add("email", "can't be empty");
    }
    if !is_email(email.as_deref()) {
        e.add("email", "should be an email");
    }
    if blank(password.as_deref()) {
        e.add("password", "can't be empty");
    }
    e.check()?;
    if let Some(u) = find_user(&st.db, "email", email.as_deref()).await? {
        let matches = looks_like_bcrypt(u.password.as_deref())
            && bcrypt::verify(password.unwrap_or_default(), u.password.as_deref().unwrap_or("")).unwrap_or(false);
        if matches {
            return user_answer(&st.db, &u.id, Some(to_token(&u.id))).await;
        }
    }
    Err(Fail::Json(422, json!({ "message": "invalid email or password" })))
}

// ---- CurrentUserApi

pub async fn current_user(State(st): State<AppState>, p: Principal, headers: HeaderMap) -> R<Response> {
    user_answer(&st.db, &me(&p).id, token_of(&headers)).await
}

pub async fn update_user(State(st): State<AppState>, p: Principal, method: Method, headers: HeaderMap, body: Bytes) -> R<Response> {
    let user = me(&p).clone();
    let b = read_bean(
        &method,
        &headers,
        &body,
        "user",
        &[("email", Str), ("password", Str), ("username", Str), ("bio", Str), ("image", Str)],
    )?;
    // UpdateUserParam: absent fields keep their default "", null stays null
    let val = |k: &str| -> Option<String> { if b.contains_key(k) { s(&b, k) } else { Some(String::new()) } };
    let (email, username) = (val("email"), val("username"));
    let mut e = FieldErrors::default();
    if !is_email(email.as_deref()) {
        e.add("email", "should be an email");
    }
    e.check()?;
    let mut e = FieldErrors::default();
    if find_user(&st.db, "email", email.as_deref()).await?.is_some_and(|u| u.id != user.id) {
        e.add("email", "email already exist");
    }
    if find_user(&st.db, "username", username.as_deref()).await?.is_some_and(|u| u.id != user.id) {
        e.add("username", "username already exist");
    }
    e.check()?;
    update_user_row(&st.db, user, email, username, val("password"), val("bio"), val("image")).await?;
    user_answer(&st.db, &me(&p).id, token_of(&headers)).await
}

/// `User.update` ignores empty values; the password is stored as sent (the original never encodes it here).
/// `UserMapper.update` keeps a column when its value is not "".
async fn update_user_row(
    db: &SqlitePool,
    mut u: User,
    email: Option<String>,
    username: Option<String>,
    password: Option<String>,
    bio: Option<String>,
    image: Option<String>,
) -> R<()> {
    let set_if = |slot: &mut Option<String>, v: Option<String>| {
        if let Some(v) = v.filter(|v| !v.is_empty()) {
            *slot = Some(v);
        }
    };
    set_if(&mut u.email, email);
    set_if(&mut u.username, username);
    set_if(&mut u.password, password);
    set_if(&mut u.bio, bio);
    set_if(&mut u.image, image);
    let cols: Vec<(&str, Option<String>)> =
        vec![("username", u.username), ("email", u.email), ("password", u.password), ("bio", u.bio), ("image", u.image)];
    let set: Vec<(&str, Option<String>)> = cols.into_iter().filter(|(_, v)| v.as_deref() != Some("")).collect();
    if set.is_empty() {
        return Err(Fail::Boot(500));
    }
    let sql = format!("update users set {} where id = ?", set.iter().map(|(c, _)| format!("{c} = ?")).collect::<Vec<_>>().join(", "));
    let mut q = sqlx_core::query::query(&sql);
    for (_, v) in &set {
        q = q.bind(v);
    }
    q.bind(&u.id).execute(db).await?;
    Ok(())
}

// ---- ArticlesApi

pub async fn create_article(State(st): State<AppState>, p: Principal, method: Method, headers: HeaderMap, body: Bytes) -> R<Response> {
    let b = read_bean(
        &method,
        &headers,
        &body,
        "article",
        &[("title", Str), ("description", Str), ("body", Str), ("tagList", StrList)],
    )?;
    let (title, description, text) = (s(&b, "title"), s(&b, "description"), s(&b, "body"));
    // DuplicatedArticleValidator calls Article.toSlug(title): a null title is a NullPointerException
    let Some(title) = title else { return Err(Fail::Boot(500)) };
    let mut e = FieldErrors::default();
    if blank(Some(&title)) {
        e.add("title", "can't be empty");
    }
    let taken = sqlx_core::query::query("select id from articles where slug = ?").bind(to_slug(&title)).fetch_optional(&st.db).await?;
    if taken.is_some() {
        e.add("title", "article name exists");
    }
    if blank(description.as_deref()) {
        e.add("description", "can't be empty");
    }
    if blank(text.as_deref()) {
        e.add("body", "can't be empty");
    }
    e.check()?;
    // new HashSet<>(tagList): a missing or null list is a NullPointerException
    let tags: Vec<Option<String>> = match b.get("tagList") {
        Some(Value::Array(a)) => a.iter().map(|v| v.as_str().map(str::to_string)).collect(),
        _ => return Err(Fail::Boot(500)),
    };
    let id = uuid();
    let now = now_ms();
    let mut tx = st.db.begin().await?;
    for name in java_hash_set_order(&tags) {
        let found = match &name {
            Some(n) => sqlx_core::query::query("select id, name from tags where name = ?").bind(n).fetch_optional(&mut *tx).await?,
            None => None,
        };
        let tag_id: String = match found {
            Some(r) => r.try_get("id")?,
            None => {
                let t = uuid();
                sqlx_core::query::query("insert into tags (id, name) values (?, ?)").bind(&t).bind(&name).execute(&mut *tx).await?;
                t
            }
        };
        sqlx_core::query::query("insert into article_tags (article_id, tag_id) values(?, ?)").bind(&id).bind(&tag_id).execute(&mut *tx).await?;
    }
    sqlx_core::query::query("insert into articles(id, slug, title, description, body, user_id, created_at, updated_at) values(?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(&id)
        .bind(to_slug(&title))
        .bind(&title)
        .bind(&description)
        .bind(&text)
        .bind(&me(&p).id)
        .bind(now)
        .bind(now)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    let a = article_where(&st.db, "id", &id, p.0.as_ref()).await?.ok_or(Fail::Boot(500))?;
    ok(json!({ "article": a.json() }))
}

pub async fn feed(State(st): State<AppState>, p: Principal, RawQuery(q): RawQuery) -> R<Response> {
    let (offset, limit) = page(int_param(&q, "offset", 0)?, int_param(&q, "limit", 20)?);
    let u = me(&p);
    let followed: Vec<String> = sqlx_core::query::query("select F.follow_id f from follows F where F.user_id = ?")
        .bind(&u.id)
        .fetch_all(&st.db)
        .await?
        .iter()
        .map(|r| r.try_get("f"))
        .collect::<Result<_, _>>()?;
    if followed.is_empty() {
        return ok(json!({ "articles": [], "articlesCount": 0 }));
    }
    let l = in_list(followed.len());
    // no order by, and limit/offset count joined rows (one row per tag): kept as the original has it
    let sql_q1 = format!("{SELECT_ARTICLE_DATA} where A.user_id in {l} limit ?, ?");
    let mut q1 = sqlx_core::query::query(&sql_q1);
    for f in &followed {
        q1 = q1.bind(f.clone());
    }
    let rows = q1.bind(offset).bind(limit).fetch_all(&st.db).await?;
    let mut articles = group_articles(&rows)?;
    // fillExtraInfo runs on an empty page too: MyBatis renders `in ()` as nothing, a syntax error, so the original
    // answers 500 when the followed users have no article in the page
    fill_many(&st.db, &mut articles, Some(u)).await?;
    let sql_q2 = format!("select count(1) c from articles A where A.user_id in {l}");
    let mut q2 = sqlx_core::query::query(&sql_q2);
    for f in &followed {
        q2 = q2.bind(f.clone());
    }
    let count: i64 = q2.fetch_one(&st.db).await?.try_get("c")?;
    ok(json!({ "articles": articles.iter().map(ArticleData::json).collect::<Vec<_>>(), "articlesCount": count }))
}

pub async fn list_articles(State(st): State<AppState>, p: Principal, RawQuery(q): RawQuery) -> R<Response> {
    let (offset, limit) = page(int_param(&q, "offset", 0)?, int_param(&q, "limit", 20)?);
    let mut parts: Vec<&str> = Vec::new();
    let mut params: Vec<String> = Vec::new();
    if let Some(t) = query(&q, "tag") {
        parts.push("T.name = ?");
        params.push(t);
    }
    if let Some(a) = query(&q, "author") {
        parts.push("AND AU.username = ?");
        params.push(a);
    }
    if let Some(f) = query(&q, "favorited") {
        parts.push("AND AFU.username = ?");
        params.push(f);
    }
    // MyBatis <where> strips a leading AND
    let clause = if parts.is_empty() {
        String::new()
    } else {
        let j = parts.join(" ");
        format!(" where {}", j.strip_prefix("AND ").unwrap_or(&j))
    };
    const JOINS: &str = "from articles A
      left join article_tags AT on A.id = AT.article_id
      left join tags T on T.id = AT.tag_id
      left join article_favorites AF on AF.article_id = A.id
      left join users AU on AU.id = A.user_id
      left join users AFU on AFU.id = AF.user_id";
    let sql_q1 = format!("select DISTINCT(A.id) articleId, A.created_at {JOINS}{clause} order by A.created_at desc limit ?, ?");
    let mut q1 = sqlx_core::query::query(&sql_q1);
    for x in &params {
        q1 = q1.bind(x.clone());
    }
    let ids: Vec<String> = q1.bind(offset).bind(limit).fetch_all(&st.db).await?.iter().map(|r| r.try_get("articleId")).collect::<Result<_, _>>()?;
    let sql_q2 = format!("select count(DISTINCT A.id) c {JOINS}{clause}");
    let mut q2 = sqlx_core::query::query(&sql_q2);
    for x in &params {
        q2 = q2.bind(x.clone());
    }
    let count: i64 = q2.fetch_one(&st.db).await?.try_get("c")?;
    if ids.is_empty() {
        return ok(json!({ "articles": [], "articlesCount": count }));
    }
    let sql_q3 = format!("{SELECT_ARTICLE_DATA} where A.id in {} order by A.created_at desc", in_list(ids.len()));
    let mut q3 = sqlx_core::query::query(&sql_q3);
    for i in &ids {
        q3 = q3.bind(i.clone());
    }
    let mut articles = group_articles(&q3.fetch_all(&st.db).await?)?;
    fill_many(&st.db, &mut articles, p.0.as_ref()).await?;
    ok(json!({ "articles": articles.iter().map(ArticleData::json).collect::<Vec<_>>(), "articlesCount": count }))
}

// ---- ArticleApi

struct ArticleRow {
    id: String,
    user_id: Option<String>,
    slug: Option<String>,
    title: Option<String>,
    description: Option<String>,
    body: Option<String>,
}

async fn article_row(db: &SqlitePool, slug: &str) -> R<Option<ArticleRow>> {
    let r = sqlx_core::query::query("select id, user_id, slug, title, description, body from articles where slug = ?").bind(slug).fetch_optional(db).await?;
    Ok(match r {
        Some(r) => Some(ArticleRow {
            id: r.try_get("id")?,
            user_id: r.try_get("user_id")?,
            slug: r.try_get("slug")?,
            title: r.try_get("title")?,
            description: r.try_get("description")?,
            body: r.try_get("body")?,
        }),
        None => None,
    })
}

pub async fn get_article(State(st): State<AppState>, parts: Parts) -> R<Response> {
    let slug = segment(&parts, 2)?;
    let p = parts.extensions.get::<Principal>().cloned().unwrap_or(Principal(None));
    let a = article_where(&st.db, "slug", &slug, p.0.as_ref()).await?.ok_or_else(not_found)?;
    ok(json!({ "article": a.json() }))
}

pub async fn update_article(State(st): State<AppState>, parts: Parts, body: Bytes) -> R<Response> {
    let slug = segment(&parts, 2)?;
    let p = parts.extensions.get::<Principal>().cloned().unwrap_or(Principal(None));
    let b: Bean = read_bean(&parts.method, &parts.headers, &body, "article", &[("title", Str), ("body", Str), ("description", Str)])?;
    let mut a = article_row(&st.db, &slug).await?.ok_or_else(not_found)?;
    if a.user_id.as_deref() != Some(me(&p).id.as_str()) {
        return Err(forbidden());
    }
    let val = |k: &str| -> Option<String> { if b.contains_key(k) { s(&b, k) } else { Some(String::new()) } };
    // Article.update ignores empty values; ArticleMapper.update never writes updated_at
    if let Some(t) = val("title").filter(|t| !t.is_empty()) {
        a.slug = Some(to_slug(&t));
        a.title = Some(t);
    }
    if let Some(d) = val("description").filter(|d| !d.is_empty()) {
        a.description = Some(d);
    }
    if let Some(x) = val("body").filter(|x| !x.is_empty()) {
        a.body = Some(x);
    }
    sqlx_core::query::query("update articles set title = ?, slug = ?, description = ?, body = ? where id = ?")
        .bind(&a.title)
        .bind(&a.slug)
        .bind(&a.description)
        .bind(&a.body)
        .bind(&a.id)
        .execute(&st.db)
        .await?;
    let out = article_where(&st.db, "slug", a.slug.as_deref().unwrap_or(""), p.0.as_ref()).await?.ok_or(Fail::Boot(500))?;
    ok(json!({ "article": out.json() }))
}

pub async fn delete_article(State(st): State<AppState>, parts: Parts) -> R<Response> {
    let slug = segment(&parts, 2)?;
    let p = parts.extensions.get::<Principal>().cloned().unwrap_or(Principal(None));
    let a = article_row(&st.db, &slug).await?.ok_or_else(not_found)?;
    if a.user_id.as_deref() != Some(me(&p).id.as_str()) {
        return Err(forbidden());
    }
    sqlx_core::query::query("delete from articles where id = ?").bind(&a.id).execute(&st.db).await?;
    Ok(StatusCode::NO_CONTENT.into_response())
}

// ---- ArticleFavoriteApi

pub async fn favorite(State(st): State<AppState>, parts: Parts) -> R<Response> {
    let slug = segment(&parts, 2)?;
    let p = parts.extensions.get::<Principal>().cloned().unwrap_or(Principal(None));
    let a = article_row(&st.db, &slug).await?.ok_or_else(not_found)?;
    let uid = me(&p).id.clone();
    if parts.method == Method::POST {
        let exists = sqlx_core::query::query("select 1 from article_favorites where article_id = ? and user_id = ?").bind(&a.id).bind(&uid).fetch_optional(&st.db).await?;
        if exists.is_none() {
            sqlx_core::query::query("insert into article_favorites (article_id, user_id) values (?, ?)").bind(&a.id).bind(&uid).execute(&st.db).await?;
        }
    } else {
        sqlx_core::query::query("delete from article_favorites where article_id = ? and user_id = ?").bind(&a.id).bind(&uid).execute(&st.db).await?;
    }
    let out = article_where(&st.db, "slug", &slug, p.0.as_ref()).await?.ok_or(Fail::Boot(500))?;
    ok(json!({ "article": out.json() }))
}

// ---- CommentsApi

pub async fn create_comment(State(st): State<AppState>, parts: Parts, body: Bytes) -> R<Response> {
    let slug = segment(&parts, 2)?;
    let p = parts.extensions.get::<Principal>().cloned().unwrap_or(Principal(None));
    let b = read_bean(&parts.method, &parts.headers, &body, "comment", &[("body", Str)])?;
    let text = s(&b, "body");
    if blank(text.as_deref()) {
        let mut e = FieldErrors::default();
        e.add("body", "can't be empty");
        e.check()?;
    }
    let a = article_row(&st.db, &slug).await?.ok_or_else(not_found)?;
    let u = me(&p);
    let id = uuid();
    let now = now_ms();
    sqlx_core::query::query("insert into comments(id, body, user_id, article_id, created_at, updated_at) values (?, ?, ?, ?, ?, ?)")
        .bind(&id)
        .bind(&text)
        .bind(&u.id)
        .bind(&a.id)
        .bind(now)
        .bind(now)
        .execute(&st.db)
        .await?;
    let r = sqlx_core::query::query(&format!("{SELECT_COMMENT} where C.id = ?")).bind(&id).fetch_one(&st.db).await?;
    let mut c = db::comment_of(&r)?;
    c.profile.following = is_following(&st.db, &u.id, c.profile.id.as_deref()).await?;
    Ok(json(StatusCode::CREATED, json!({ "comment": c.json() })))
}

pub async fn list_comments(State(st): State<AppState>, parts: Parts) -> R<Response> {
    let slug = segment(&parts, 2)?;
    let p = parts.extensions.get::<Principal>().cloned().unwrap_or(Principal(None));
    let a = article_row(&st.db, &slug).await?.ok_or_else(not_found)?;
    let rows = sqlx_core::query::query(&format!("{SELECT_COMMENT} where C.article_id = ?")).bind(&a.id).fetch_all(&st.db).await?;
    let mut comments = rows.iter().map(db::comment_of).collect::<R<Vec<_>>>()?;
    if let Some(u) = p.0.as_ref().filter(|_| !comments.is_empty()) {
        let authors: Vec<String> = comments.iter().filter_map(|c| c.profile.id.clone()).collect();
        let following = following_authors(&st.db, &u.id, &authors).await?;
        for c in comments.iter_mut() {
            if c.profile.id.as_ref().is_some_and(|x| following.contains(x)) {
                c.profile.following = true;
            }
        }
    }
    ok(json!({ "comments": comments.iter().map(db::CommentData::json).collect::<Vec<_>>() }))
}

pub async fn delete_comment(State(st): State<AppState>, parts: Parts) -> R<Response> {
    let slug = segment(&parts, 2)?;
    let cid = segment(&parts, 4)?;
    let p = parts.extensions.get::<Principal>().cloned().unwrap_or(Principal(None));
    let a = article_row(&st.db, &slug).await?.ok_or_else(not_found)?;
    let c = sqlx_core::query::query("select id commentId, user_id commentUserId from comments where id = ? and article_id = ?")
        .bind(&cid)
        .bind(&a.id)
        .fetch_optional(&st.db)
        .await?
        .ok_or_else(not_found)?;
    let (c_id, c_user): (String, Option<String>) = (c.try_get("commentId")?, c.try_get("commentUserId")?);
    let uid = &me(&p).id;
    // AuthorizationService.canWriteComment: the article's author or the comment's author
    if a.user_id.as_ref() != Some(uid) && c_user.as_ref() != Some(uid) {
        return Err(forbidden());
    }
    sqlx_core::query::query("delete from comments where id = ?").bind(&c_id).execute(&st.db).await?;
    Ok(StatusCode::NO_CONTENT.into_response())
}

// ---- ProfileApi

pub async fn get_profile(State(st): State<AppState>, parts: Parts) -> R<Response> {
    let name = segment(&parts, 2)?;
    let p = parts.extensions.get::<Principal>().cloned().unwrap_or(Principal(None));
    let prof = find_profile(&st.db, &name, p.0.as_ref()).await?.ok_or_else(not_found)?;
    ok(json!({ "profile": prof.json() }))
}

pub async fn follow(State(st): State<AppState>, parts: Parts) -> R<Response> {
    let name = segment(&parts, 2)?;
    let p = parts.extensions.get::<Principal>().cloned().unwrap_or(Principal(None));
    let target = find_user(&st.db, "username", Some(&name)).await?.ok_or_else(not_found)?;
    let uid = me(&p).id.clone();
    let rel = sqlx_core::query::query("select F.user_id followUserId from follows F where F.user_id = ? and F.follow_id = ?")
        .bind(&uid)
        .bind(&target.id)
        .fetch_optional(&st.db)
        .await?
        .is_some();
    if parts.method == Method::POST {
        if !rel {
            sqlx_core::query::query("insert into follows(user_id, follow_id) values (?, ?)").bind(&uid).bind(&target.id).execute(&st.db).await?;
        }
    } else {
        if !rel {
            return Err(not_found());
        }
        sqlx_core::query::query("delete from follows where user_id = ? and follow_id = ?").bind(&uid).bind(&target.id).execute(&st.db).await?;
    }
    let prof = find_profile(&st.db, &name, p.0.as_ref()).await?.ok_or(Fail::Boot(500))?;
    ok(json!({ "profile": prof.json() }))
}

// ---- TagsApi

pub async fn tags(State(st): State<AppState>) -> R<Response> {
    let names: Vec<String> = sqlx_core::query::query("select name from tags").fetch_all(&st.db).await?.iter().map(|r| r.try_get("name")).collect::<Result<_, _>>()?;
    ok(json!({ "tags": names }))
}
