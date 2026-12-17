//! The controllers of the original (`app/Http/Controllers/Api/*`) with their form requests (`app/Http/Requests/Api/*`)
//! and policies, in Laravel's order: the `auth:api` middleware, then the form request's validation, then the
//! controller's lookups (`firstOrFail`), `authorize`, writes, events and the resource.

use crate::db::{self, Article, User};
use crate::errors::{forbidden, json, not_found, server_error, unauthenticated, validation, Fail, R};
use crate::input::{input, wrap};
use crate::php::{to_int, truthy};
use crate::validate::{validate, Rule};
use crate::{effects, slug, AppState};
use axum::body::Bytes;
use axum::extract::State;
use axum::http::{HeaderMap, Method, Uri};
use axum::response::Response;
use regex::Regex;
use serde_json::{json, Map, Value};
use sqlx_core::query::query;
use sqlx_core::row::Row;
use std::sync::LazyLock;

/// `User::REGEX_USERNAME = '/^[\pL\pM\pN._-]+$/u'` (PHP's `$`: end, or before a final newline).
static USERNAME: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^[\pL\pM\pN._-]+\n?\z").expect("username"));

/// Everything a controller sees of the request.
pub struct Req {
    pub input: Map<String, Value>,
    pub viewer: Option<User>,
}

/// Path segment `i`, percent-decoded.
fn seg(uri: &Uri, i: usize) -> String {
    let raw = uri.path().split('/').nth(i).unwrap_or("");
    String::from_utf8_lossy(&percent_encoding::percent_decode_str(raw).collect::<Vec<u8>>()).into_owned()
}

/// `JwtGuard::user()`: `Authorization: Token <t>`, else `?token=`, else the input `token`; a non-empty string that
/// parses, validates and names an existing user.
async fn guard(st: &AppState, headers: &HeaderMap, query_input: &Map<String, Value>, input: &Map<String, Value>) -> R<Option<User>> {
    let header = headers.get("authorization").map(|v| String::from_utf8_lossy(v.as_bytes()).into_owned()).unwrap_or_default();
    let mut token: Option<Value> = header.strip_prefix("Token ").map(|t| Value::String(t.to_string()));
    if !token.as_ref().is_some_and(truthy) {
        token = query_input.get("token").cloned();
    }
    if !token.as_ref().is_some_and(truthy) {
        token = input.get("token").cloned();
    }
    let Some(Value::String(t)) = token.filter(truthy) else { return Ok(None) };
    let Some(sub) = crate::jwt::subject(&t) else { return Ok(None) };
    let id = match &sub {
        Value::Number(_) => to_int(&sub),
        Value::String(s) if !s.is_empty() && s.bytes().all(|c| c.is_ascii_digit()) => to_int(&sub),
        _ => return Ok(None),
    };
    Ok(db::user_by_id(&st.db, id).await?)
}

async fn request(st: &AppState, method: &Method, headers: &HeaderMap, uri: &Uri, body: &[u8]) -> R<Req> {
    let input = input(method, headers, uri.query(), body);
    let q = crate::input::input(&Method::GET, &HeaderMap::new(), uri.query(), &[]);
    let viewer = guard(st, headers, &q, &input).await?;
    Ok(Req { input, viewer })
}

/// `auth:api`.
fn me(r: &Req) -> R<User> {
    r.viewer.clone().ok_or_else(unauthenticated)
}

/// A form request: validate, answer 422 with every message, or return `validated()`.
async fn form(st: &AppState, data: &Value, rules: &[(&str, Vec<Rule>)]) -> R<Map<String, Value>> {
    let (errors, validated) = validate(&st.db, data, rules).await?;
    if !errors.is_empty() {
        return Err(validation(&errors));
    }
    Ok(validated)
}

fn str_of(m: &Map<String, Value>, k: &str) -> Option<String> {
    m.get(k).and_then(|v| v.as_str()).map(|s| s.to_string())
}

fn ok_json(v: Value) -> R<Response> {
    Ok(json(200, &v))
}

fn effect(r: Result<(), String>) -> R<()> {
    r.map_err(|e| {
        eprintln!("side effect failed: {e}");
        server_error()
    })
}

pub async fn register(State(st): State<AppState>, method: Method, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    let r = request(&st, &method, &headers, &uri, &body).await?;
    let data = wrap(r.input.get("user"));
    let v = form(&st, &data, &[
        ("username", vec![Rule::Required, Rule::Str, Rule::Regex(&USERNAME), Rule::Max(255.0), Rule::Unique { table: "users", column: "username", ignore: None }]),
        ("email", vec![Rule::Required, Rule::Str, Rule::Email, Rule::Max(255.0), Rule::Unique { table: "users", column: "email", ignore: None }]),
        ("password", vec![Rule::Required, Rule::Str, Rule::Max(255.0), Rule::PasswordMin(8)]),
    ])
    .await?;
    let hash = bcrypt::hash_with_result(str_of(&v, "password").unwrap_or_default(), crate::bcrypt_rounds())
        .map_err(|_| server_error())?
        .format_for_version(bcrypt::Version::TwoY);
    let now = db::now();
    let id: i64 = query(r#"insert into "users" ("username", "email", "password", "updated_at", "created_at") values ($1, $2, $3, $4, $5) returning "id""#)
        .bind(str_of(&v, "username"))
        .bind(str_of(&v, "email"))
        .bind(hash)
        .bind(now)
        .bind(now)
        .fetch_one(&st.db)
        .await?
        .try_get(0)?;
    let Some(u) = db::user_by_id(&st.db, id).await? else { return Err(server_error()) };
    Ok(json(201, &db::user_json(&u)))
}

pub async fn login(State(st): State<AppState>, method: Method, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    let r = request(&st, &method, &headers, &uri, &body).await?;
    let data = wrap(r.input.get("user"));
    let v = form(&st, &data, &[("email", vec![Rule::Required, Rule::Str, Rule::Email]), ("password", vec![Rule::Required, Rule::Str])]).await?;
    // Auth::attempt: the user by email, then Hash::check
    if let Some(u) = db::user_by(&st.db, "email", &str_of(&v, "email").unwrap_or_default()).await? {
        let pw = str_of(&v, "password").unwrap_or_default();
        if bcrypt::verify(pw, &u.password).unwrap_or(false) {
            return ok_json(db::user_json(&u));
        }
    }
    Err(Fail(json(422, &json!({ "message": "The given data was invalid.", "errors": { "user": ["These credentials do not match our records."] } }))))
}

pub async fn current_user(State(st): State<AppState>, method: Method, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    let r = request(&st, &method, &headers, &uri, &body).await?;
    let u = me(&r)?;
    ok_json(db::user_json(&u))
}

pub async fn update_user(State(st): State<AppState>, method: Method, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    let r = request(&st, &method, &headers, &uri, &body).await?;
    let u = me(&r)?;
    let data = wrap(r.input.get("user"));
    let v = form(&st, &data, &[
        ("username", vec![Rule::Sometimes, Rule::Str, Rule::Max(255.0), Rule::Regex(&USERNAME), Rule::Unique { table: "users", column: "username", ignore: Some(u.id) }]),
        ("email", vec![Rule::Sometimes, Rule::Str, Rule::Email, Rule::Max(255.0), Rule::Unique { table: "users", column: "email", ignore: Some(u.id) }]),
        ("bio", vec![Rule::Sometimes, Rule::Nullable, Rule::Str]),
        ("image", vec![Rule::Sometimes, Rule::Nullable, Rule::Str, Rule::Url]),
    ])
    .await?;
    if v.is_empty() {
        return Err(Fail(json(422, &json!({ "message": "The given data was invalid.", "errors": { "any": ["At least one field must be present."] } }))));
    }
    // $user->update($attrs): only the attributes that changed, then updated_at
    let current = json!({ "username": u.username, "email": u.email, "bio": u.bio, "image": u.image });
    let dirty: Vec<(&String, &Value)> = v.iter().filter(|(k, val)| current.get(k.as_str()) != Some(val)).collect();
    if !dirty.is_empty() {
        let mut sets: Vec<String> = dirty.iter().enumerate().map(|(i, (k, _))| format!("\"{k}\" = ${}", i + 1)).collect();
        sets.push(format!("\"updated_at\" = ${}", dirty.len() + 1));
        let sql = format!("update \"users\" set {} where \"id\" = ${}", sets.join(", "), dirty.len() + 2);
        let mut q = query(&sql);
        for (_, val) in &dirty {
            q = q.bind(val.as_str().map(|s| s.to_string()));
        }
        q.bind(db::now()).bind(u.id).execute(&st.db).await?;
    }
    let Some(u) = db::user_by_id(&st.db, u.id).await? else { return Err(server_error()) };
    ok_json(db::user_json(&u))
}

async fn profile_or_404(st: &AppState, username: &str) -> R<User> {
    match db::user_by(&st.db, "username", username).await? {
        Some(u) => Ok(u),
        None => not_found(),
    }
}

pub async fn get_profile(State(st): State<AppState>, method: Method, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    let r = request(&st, &method, &headers, &uri, &body).await?;
    let p = profile_or_404(&st, &seg(&uri, 3)).await?;
    ok_json(json!({ "profile": db::profile_json(&st.db, &p, r.viewer.as_ref()).await? }))
}

pub async fn follow(State(st): State<AppState>, method: Method, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    let r = request(&st, &method, &headers, &uri, &body).await?;
    let u = me(&r)?;
    let p = profile_or_404(&st, &seg(&uri, 3)).await?;
    // $profile->followers()->syncWithoutDetaching($user): `author_id` is the follower, `follower_id` the followed
    let attached = query(r#"select * from "author_follower" where "author_follower"."follower_id" = $1"#)
        .bind(p.id)
        .fetch_all(&st.db)
        .await?
        .iter()
        .any(|row| row.try_get::<i64, _>("author_id").ok() == Some(u.id));
    if !attached {
        query(r#"insert into "author_follower" ("author_id", "follower_id") values ($1, $2)"#).bind(u.id).bind(p.id).execute(&st.db).await?;
        effect(effects::author_followed(&p.email, &p.username, &u.username).await)?;
    }
    ok_json(json!({ "profile": db::profile_json(&st.db, &p, Some(&u)).await? }))
}

pub async fn unfollow(State(st): State<AppState>, method: Method, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    let r = request(&st, &method, &headers, &uri, &body).await?;
    let u = me(&r)?;
    let p = profile_or_404(&st, &seg(&uri, 3)).await?;
    query(r#"delete from "author_follower" where "author_follower"."follower_id" = $1 and "author_follower"."author_id" in ($2)"#)
        .bind(p.id)
        .bind(u.id)
        .execute(&st.db)
        .await?;
    ok_json(json!({ "profile": db::profile_json(&st.db, &p, Some(&u)).await? }))
}

fn page_rules() -> Vec<(&'static str, Vec<Rule>)> {
    vec![("limit", vec![Rule::Sometimes, Rule::Integer, Rule::Min(0.0)]), ("offset", vec![Rule::Sometimes, Rule::Integer, Rule::Min(0.0)])]
}

/// `(int) ($filter['limit'] ?? 20)`.
fn page(v: &Map<String, Value>) -> (i64, i64) {
    let limit = v.get("limit").filter(|x| !x.is_null()).map(to_int).unwrap_or(20);
    let offset = v.get("offset").filter(|x| !x.is_null()).map(to_int).unwrap_or(0);
    (limit, offset)
}

async fn collection(st: &AppState, rows: Vec<Article>, viewer: Option<&User>) -> R<Response> {
    let mut out = Vec::new();
    for a in &rows {
        out.push(db::article_json(&st.db, a, viewer).await?);
    }
    let n = out.len();
    ok_json(json!({ "articles": out, "articlesCount": n }))
}

pub async fn list_articles(State(st): State<AppState>, method: Method, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    let r = request(&st, &method, &headers, &uri, &body).await?;
    let mut rules = page_rules();
    for k in ["tag", "author", "favorited"] {
        rules.push((k, vec![Rule::Sometimes, Rule::Str]));
    }
    let v = form(&st, &Value::Object(r.input.clone()), &rules).await?;
    let (limit, offset) = page(&v);
    let mut conds: Vec<String> = Vec::new();
    let mut binds: Vec<String> = Vec::new();
    let mut n = 0;
    let mut next = || {
        n += 1;
        n
    };
    if let Some(t) = v.get("tag").filter(|x| truthy(x)) {
        conds.push(format!(r#"exists (select * from "tags" inner join "article_tag" on "tags"."id" = "article_tag"."tag_id" where "articles"."id" = "article_tag"."article_id" and "name" = ${})"#, next()));
        binds.push(crate::php::to_string(t));
    }
    if let Some(a) = v.get("author").filter(|x| truthy(x)) {
        conds.push(format!(r#"exists (select * from "users" where "articles"."author_id" = "users"."id" and "username" = ${})"#, next()));
        binds.push(crate::php::to_string(a));
    }
    if let Some(f) = v.get("favorited").filter(|x| truthy(x)) {
        conds.push(format!(r#"exists (select * from "users" inner join "article_favorite" on "users"."id" = "article_favorite"."user_id" where "articles"."id" = "article_favorite"."article_id" and "username" = ${})"#, next()));
        binds.push(crate::php::to_string(f));
    }
    let wh = if conds.is_empty() { String::new() } else { format!(" where {}", conds.join(" and ")) };
    let (l, o) = (next(), next());
    let sql = format!(r#"select * from "articles"{wh} order by "created_at" desc, "id" desc limit ${l} offset ${o}"#);
    let mut q = query(&sql);
    for b in binds {
        q = q.bind(b);
    }
    let rows = q.bind(limit).bind(offset).fetch_all(&st.db).await?.iter().map(db::article_of).collect::<Result<Vec<_>, _>>()?;
    collection(&st, rows, r.viewer.as_ref()).await
}

pub async fn feed(State(st): State<AppState>, method: Method, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    let r = request(&st, &method, &headers, &uri, &body).await?;
    let u = me(&r)?;
    let v = form(&st, &Value::Object(r.input.clone()), &page_rules()).await?;
    let (limit, offset) = page(&v);
    // $user->authors->pluck('id'), then whereIn (an empty list is `0 = 1`)
    let ids: Vec<i64> = query(r#"select "users".*, "author_follower"."author_id" as "pivot_author_id", "author_follower"."follower_id" as "pivot_follower_id" from "users" inner join "author_follower" on "users"."id" = "author_follower"."follower_id" where "author_follower"."author_id" = $1"#)
        .bind(u.id)
        .fetch_all(&st.db)
        .await?
        .iter()
        .map(|row| row.try_get("id"))
        .collect::<Result<_, _>>()?;
    let rows = if ids.is_empty() {
        query(r#"select * from "articles" where exists (select * from "users" where "articles"."author_id" = "users"."id" and 0 = 1) order by "created_at" desc, "id" desc limit $1 offset $2"#)
            .bind(limit)
            .bind(offset)
            .fetch_all(&st.db)
            .await?
    } else {
        let list = (1..=ids.len()).map(|i| format!("${i}")).collect::<Vec<_>>().join(", ");
        let sql = format!(
            r#"select * from "articles" where exists (select * from "users" where "articles"."author_id" = "users"."id" and "id" in ({list})) order by "created_at" desc, "id" desc limit ${} offset ${}"#,
            ids.len() + 1,
            ids.len() + 2
        );
        let mut q = query(&sql);
        for id in &ids {
            q = q.bind(*id);
        }
        q.bind(limit).bind(offset).fetch_all(&st.db).await?
    };
    let rows = rows.iter().map(db::article_of).collect::<Result<Vec<_>, _>>()?;
    collection(&st, rows, Some(&u)).await
}

/// `BaseArticleRequest::prepareForValidation` and `validationData`: the article's fields, with `slug` derived from a
/// string title (and removed otherwise).
fn article_data(input: &Map<String, Value>) -> Value {
    let mut data = wrap(input.get("article"));
    if let Value::Object(m) = &mut data {
        match m.get("title") {
            Some(Value::String(t)) => {
                let s = slug::slug(t);
                m.insert("slug".into(), Value::String(s));
            }
            _ => {
                m.remove("slug");
            }
        }
    }
    data
}

async fn article_reply(st: &AppState, status: u16, a: &Article, viewer: Option<&User>) -> R<Response> {
    Ok(json(status, &json!({ "article": db::article_json(&st.db, a, viewer).await? })))
}

pub async fn create_article(State(st): State<AppState>, method: Method, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    let r = request(&st, &method, &headers, &uri, &body).await?;
    let u = me(&r)?;
    let data = article_data(&r.input);
    let v = form(&st, &data, &[
        ("title", vec![Rule::Str, Rule::Max(255.0), Rule::Required]),
        ("slug", vec![Rule::Str, Rule::Max(255.0), Rule::Unique { table: "articles", column: "slug", ignore: None }, Rule::Required]),
        ("description", vec![Rule::Str, Rule::Max(510.0), Rule::Required]),
        ("body", vec![Rule::Str, Rule::Required]),
        ("tagList", vec![Rule::Sometimes, Rule::Array]),
        ("tagList.*", vec![Rule::Required, Rule::Str, Rule::Max(255.0)]),
    ])
    .await?;
    let now = db::now();
    let id: i64 = query(r#"insert into "articles" ("title", "slug", "description", "body", "author_id", "updated_at", "created_at") values ($1, $2, $3, $4, $5, $6, $7) returning "id""#)
        .bind(str_of(&v, "title"))
        .bind(str_of(&v, "slug"))
        .bind(str_of(&v, "description"))
        .bind(str_of(&v, "body"))
        .bind(u.id)
        .bind(now)
        .bind(now)
        .fetch_one(&st.db)
        .await?
        .try_get(0)?;
    // attachTags: Tag::firstOrCreate, then syncWithoutDetaching, one tag at a time
    let names: Vec<Value> = match v.get("tagList") {
        Some(Value::Array(a)) => a.clone(),
        Some(Value::Object(o)) => o.values().cloned().collect(),
        _ => Vec::new(),
    };
    for name in names {
        let name = crate::php::to_string(&name);
        let tag_id: i64 = match query(r#"select * from "tags" where ("name" = $1) limit 1"#).bind(&name).fetch_optional(&st.db).await? {
            Some(row) => row.try_get("id")?,
            None => query(r#"insert into "tags" ("name", "updated_at", "created_at") values ($1, $2, $3) returning "id""#)
                .bind(&name)
                .bind(now)
                .bind(now)
                .fetch_one(&st.db)
                .await?
                .try_get(0)?,
        };
        let linked = query(r#"select * from "article_tag" where "article_tag"."article_id" = $1"#)
            .bind(id)
            .fetch_all(&st.db)
            .await?
            .iter()
            .any(|row| row.try_get::<i64, _>("tag_id").ok() == Some(tag_id));
        if !linked {
            query(r#"insert into "article_tag" ("article_id", "tag_id") values ($1, $2)"#).bind(id).bind(tag_id).execute(&st.db).await?;
        }
    }
    let Some(a) = db::article_by_id(&st.db, id).await? else { return Err(server_error()) };
    effect(effects::article_published(&a.slug, &a.title, &u.username).await)?;
    article_reply(&st, 201, &a, Some(&u)).await
}

pub async fn get_article(State(st): State<AppState>, method: Method, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    let r = request(&st, &method, &headers, &uri, &body).await?;
    let Some(a) = db::article_by_slug(&st.db, &seg(&uri, 3)).await? else { return not_found() };
    article_reply(&st, 200, &a, r.viewer.as_ref()).await
}

pub async fn update_article(State(st): State<AppState>, method: Method, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    update_article_slug(st, method, headers, uri.clone(), seg(&uri, 3), body).await
}

/// `PUT /api/articles/{slug}`; also `PUT /api/articles/feed`, which the router matches to `{slug}`.
pub async fn update_article_slug(st: AppState, method: Method, headers: HeaderMap, uri: Uri, slug: String, body: Bytes) -> R<Response> {
    let r = request(&st, &method, &headers, &uri, &body).await?;
    let u = me(&r)?;
    // the rules ignore the current article in the slug's unique check (`Article::whereSlug(...)->first()`)
    let current: Option<i64> = query(r#"select * from "articles" where "slug" = $1 limit 1"#)
        .bind(&slug)
        .fetch_optional(&st.db)
        .await?
        .map(|row| row.try_get("id"))
        .transpose()?;
    let data = article_data(&r.input);
    let v = form(&st, &data, &[
        ("title", vec![Rule::Str, Rule::Max(255.0), Rule::RequiredWithoutAll(&["description", "body"])]),
        ("slug", vec![Rule::Str, Rule::Max(255.0), Rule::Unique { table: "articles", column: "slug", ignore: current }, Rule::RequiredWith(&["title"])]),
        ("description", vec![Rule::Str, Rule::Max(510.0), Rule::RequiredWithoutAll(&["title", "body"])]),
        ("body", vec![Rule::Str, Rule::RequiredWithoutAll(&["title", "description"])]),
    ])
    .await?;
    let Some(a) = db::article_by_slug(&st.db, &slug).await? else { return not_found() };
    if a.author_id != u.id {
        return forbidden();
    }
    let current = json!({ "slug": a.slug, "title": a.title, "description": a.description, "body": a.body });
    let dirty: Vec<(&String, &Value)> = v.iter().filter(|(k, val)| current.get(k.as_str()) != Some(val)).collect();
    if !dirty.is_empty() {
        let mut sets: Vec<String> = dirty.iter().enumerate().map(|(i, (k, _))| format!("\"{k}\" = ${}", i + 1)).collect();
        sets.push(format!("\"updated_at\" = ${}", dirty.len() + 1));
        let sql = format!("update \"articles\" set {} where \"id\" = ${}", sets.join(", "), dirty.len() + 2);
        let mut q = query(&sql);
        for (_, val) in &dirty {
            q = q.bind(val.as_str().map(|s| s.to_string()));
        }
        q.bind(db::now()).bind(a.id).execute(&st.db).await?;
    }
    let Some(a) = db::article_by_id(&st.db, a.id).await? else { return Err(server_error()) };
    article_reply(&st, 200, &a, Some(&u)).await
}

pub async fn delete_article(State(st): State<AppState>, method: Method, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    delete_article_slug(st, method, headers, uri.clone(), seg(&uri, 3), body).await
}

pub async fn delete_article_slug(st: AppState, method: Method, headers: HeaderMap, uri: Uri, slug: String, body: Bytes) -> R<Response> {
    let r = request(&st, &method, &headers, &uri, &body).await?;
    let u = me(&r)?;
    let Some(a) = db::article_by_slug(&st.db, &slug).await? else { return not_found() };
    if a.author_id != u.id {
        return forbidden();
    }
    // comments, tag links and favorites go with it: ON DELETE CASCADE
    query(r#"delete from "articles" where "id" = $1"#).bind(a.id).execute(&st.db).await?;
    ok_json(json!({ "message": "Article deleted." }))
}

pub async fn update_feed_slug(State(st): State<AppState>, method: Method, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    update_article_slug(st, method, headers, uri, "feed".into(), body).await
}

pub async fn delete_feed_slug(State(st): State<AppState>, method: Method, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    delete_article_slug(st, method, headers, uri, "feed".into(), body).await
}

pub async fn list_comments(State(st): State<AppState>, method: Method, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    let r = request(&st, &method, &headers, &uri, &body).await?;
    let Some(a) = db::article_by_slug(&st.db, &seg(&uri, 3)).await? else { return not_found() };
    let rows = query(r#"select * from "comments" where "comments"."article_id" = $1 and "comments"."article_id" is not null and "comments"."deleted_at" is null"#)
        .bind(a.id)
        .fetch_all(&st.db)
        .await?;
    let mut out = Vec::new();
    for row in &rows {
        out.push(db::comment_json(&st.db, &db::comment_of(row)?, r.viewer.as_ref()).await?);
    }
    ok_json(json!({ "comments": out }))
}

pub async fn create_comment(State(st): State<AppState>, method: Method, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    let r = request(&st, &method, &headers, &uri, &body).await?;
    let u = me(&r)?;
    let data = wrap(r.input.get("comment"));
    form(&st, &data, &[("body", vec![Rule::Required, Rule::Str])]).await?;
    let Some(a) = db::article_by_slug(&st.db, &seg(&uri, 3)).await? else { return not_found() };
    // `$request->input('comment.body')`
    let text = r.input.get("comment").and_then(|c| c.get("body")).map(crate::php::to_string).unwrap_or_default();
    let now = db::now();
    let id: i64 = query(r#"insert into "comments" ("article_id", "author_id", "body", "updated_at", "created_at") values ($1, $2, $3, $4, $5) returning "id""#)
        .bind(a.id)
        .bind(u.id)
        .bind(&text)
        .bind(now)
        .bind(now)
        .fetch_one(&st.db)
        .await?
        .try_get(0)?;
    // SendNewCommentMail: the article's author, unless they wrote the comment
    if a.author_id != u.id {
        let Some(owner) = db::user_by_id(&st.db, a.author_id).await? else { return Err(server_error()) };
        effect(effects::comment_posted(&owner.email, &owner.username, &u.username, &a.title, &text).await)?;
    }
    let row = query(r#"select * from "comments" where "comments"."id" = $1"#).bind(id).fetch_one(&st.db).await?;
    Ok(json(201, &json!({ "comment": db::comment_json(&st.db, &db::comment_of(&row)?, Some(&u)).await? })))
}

pub async fn delete_comment(State(st): State<AppState>, method: Method, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    let r = request(&st, &method, &headers, &uri, &body).await?;
    let u = me(&r)?;
    let Some(a) = db::article_by_slug(&st.db, &seg(&uri, 3)).await? else { return not_found() };
    let id = crate::php::int_prefix(&seg(&uri, 5));
    let row = query(r#"select * from "comments" where "comments"."article_id" = $1 and "comments"."article_id" is not null and "comments"."id" = $2 and "comments"."deleted_at" is null limit 1"#)
        .bind(a.id)
        .bind(id)
        .fetch_optional(&st.db)
        .await?;
    let Some(row) = row else { return not_found() };
    let c = db::comment_of(&row)?;
    if c.author_id != u.id {
        return forbidden();
    }
    let now = db::now();
    query(r#"update "comments" set "deleted_at" = $1, "updated_at" = $2 where "id" = $3"#).bind(now).bind(now).bind(c.id).execute(&st.db).await?;
    ok_json(json!({ "message": "Comment deleted." }))
}

pub async fn favorite(State(st): State<AppState>, method: Method, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    let r = request(&st, &method, &headers, &uri, &body).await?;
    let u = me(&r)?;
    let Some(a) = db::article_by_slug(&st.db, &seg(&uri, 3)).await? else { return not_found() };
    let has = query(r#"select * from "article_favorite" where "article_favorite"."user_id" = $1"#)
        .bind(u.id)
        .fetch_all(&st.db)
        .await?
        .iter()
        .any(|row| row.try_get::<i64, _>("article_id").ok() == Some(a.id));
    if !has {
        query(r#"insert into "article_favorite" ("article_id", "user_id") values ($1, $2)"#).bind(a.id).bind(u.id).execute(&st.db).await?;
    }
    article_reply(&st, 200, &a, Some(&u)).await
}

pub async fn unfavorite(State(st): State<AppState>, method: Method, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    let r = request(&st, &method, &headers, &uri, &body).await?;
    let u = me(&r)?;
    let Some(a) = db::article_by_slug(&st.db, &seg(&uri, 3)).await? else { return not_found() };
    query(r#"delete from "article_favorite" where "article_favorite"."user_id" = $1 and "article_favorite"."article_id" in ($2)"#)
        .bind(u.id)
        .bind(a.id)
        .execute(&st.db)
        .await?;
    article_reply(&st, 200, &a, Some(&u)).await
}

pub async fn tags(State(st): State<AppState>) -> R<Response> {
    let names: Vec<String> = query(r#"select * from "tags""#).fetch_all(&st.db).await?.iter().map(|r| r.try_get("name")).collect::<Result<_, _>>()?;
    ok_json(json!({ "tags": names }))
}
