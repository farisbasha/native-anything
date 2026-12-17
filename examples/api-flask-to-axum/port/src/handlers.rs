//! The 19 views of the original (`conduit/user/views.py`, `profile/views.py`, `articles/views.py`), one function each,
//! with their decorators in the original's order: the token check (`jwt_required`, `jwt_optional`) runs first, then
//! `use_kwargs` loads the body, then the view. Failures answer what Flask answers at that point.

use crate::db::{self, Conn, Viewer};
use crate::errors::{empty_200, fail, fail_usage, json_response, R};
use crate::jwt::{self, JwtErr};
use crate::marsh::{envelope, invalid, json_body, load, nested, Kind, Loaded};
use crate::py::{db_datetime, query_pairs, utcnow, PyInt};
use crate::slug::slugify;
use crate::AppState;
use axum::body::Bytes;
use axum::extract::State;
use axum::http::{HeaderMap, Uri};
use axum::response::Response;
use serde_json::{json, Map, Value};
use sqlx_core::query::query;
use sqlx_core::row::Row;

const BCRYPT_LOG_ROUNDS: u32 = 13; // Config.BCRYPT_LOG_ROUNDS

/// Path segment `i` of the request path, percent-decoded as UTF-8 with replacement (Werkzeug's WSGI decoding).
fn seg(uri: &Uri, i: usize) -> String {
    let raw = uri.path().split('/').nth(i).unwrap_or("");
    String::from_utf8_lossy(&percent_encoding::percent_decode_str(raw).collect::<Vec<u8>>()).into_owned()
}

async fn begin(st: &AppState) -> R<sqlx_core::transaction::Transaction<'static, sqlx_sqlite::Sqlite>> {
    Ok(st.db.begin().await?)
}

async fn load_viewer(c: &mut Conn, identity: Value) -> R<Viewer> {
    let Some(id) = jwt::identity_to_id(&identity) else { return Err(jwt::user_load_error(&identity)) };
    let Some(user) = db::user_by_id(c, id).await? else { return Err(jwt::user_load_error(&identity)) };
    let profile_id = db::profile_id_of(c, user.id).await?;
    Ok(Viewer { user, profile_id })
}

/// `@jwt_required`.
async fn required(c: &mut Conn, headers: &HeaderMap) -> R<Viewer> {
    match jwt::identity(headers) {
        Ok(identity) => load_viewer(c, identity).await,
        Err(e) => Err(e.response()),
    }
}

/// `@jwt_optional`: no header and a header without the `Token` scheme are anonymous; any other token error is not.
async fn optional(c: &mut Conn, headers: &HeaderMap) -> R<Option<Viewer>> {
    match jwt::identity(headers) {
        Ok(identity) => Ok(Some(load_viewer(c, identity).await?)),
        Err(JwtErr::Missing) | Err(JwtErr::BadHeader) => Ok(None),
        Err(e) => Err(e.response()),
    }
}

fn truthy(v: &Value) -> bool {
    match v {
        Value::Null => false,
        Value::Bool(b) => *b,
        Value::Number(n) => n.as_f64() != Some(0.0),
        Value::String(s) => !s.is_empty(),
        Value::Array(a) => !a.is_empty(),
        Value::Object(o) => !o.is_empty(),
    }
}

type Kw = Vec<(&'static str, Loaded)>;

fn take(kw: &mut Kw, attr: &str) -> Option<Loaded> {
    kw.iter().position(|(a, _)| *a == attr).map(|i| kw.remove(i).1)
}

fn has(kw: &Kw, attr: &str) -> bool {
    kw.iter().any(|(a, _)| *a == attr)
}

fn text(l: Option<Loaded>) -> Option<String> {
    match l {
        Some(Loaded::Str(s)) => Some(s),
        _ => None,
    }
}

fn when(l: Option<Loaded>) -> Option<String> {
    match l {
        Some(Loaded::DateTime(d)) => Some(db_datetime(&d)),
        _ => None,
    }
}

const USER_SPEC: &[(&str, &str, Kind)] = &[
    ("username", "username", Kind::Str),
    ("email", "email", Kind::Email),
    ("password", "password", Kind::Str),
    ("bio", "bio", Kind::Str),
    ("image", "image", Kind::Url),
    ("updatedAt", "updated_at", Kind::DateTime),
];

/// `use_kwargs(user_schema)`: `UserSchema.make_user` drops a falsy `email` or `image`, then the fields load.
fn user_kwargs(headers: &HeaderMap, raw: &[u8]) -> R<Kw> {
    let mut data = envelope(headers, raw, "user")?;
    for k in ["email", "image"] {
        if data.get(k).is_some_and(|v| !truthy(v)) {
            data.remove(k);
        }
    }
    let mut errors = false;
    nested(&data, "user", &mut errors)?;
    let kw = load(&data, USER_SPEC, &mut errors);
    if errors {
        return Err(invalid());
    }
    Ok(kw)
}

/// Flask-Bcrypt `generate_password_hash`: bcrypt refuses a password over 72 bytes (`ValueError`, a 500).
fn hash_password(pw: &str) -> R<Vec<u8>> {
    if pw.len() > 72 {
        return fail(500);
    }
    match bcrypt::hash_with_result(pw, BCRYPT_LOG_ROUNDS) {
        Ok(h) => Ok(h.format_for_version(bcrypt::Version::TwoB).into_bytes()),
        Err(_) => fail(500),
    }
}

/// Flask-Bcrypt `check_password_hash`: a NULL or malformed stored hash, or a long password, is an exception.
fn check_password(stored: &Option<Vec<u8>>, pw: &str) -> R<bool> {
    let Some(stored) = stored else { return fail(500) };
    if pw.len() > 72 {
        return fail(500);
    }
    let Ok(stored) = std::str::from_utf8(stored) else { return fail(500) };
    bcrypt::verify(pw, stored).or_else(|_| fail(500))
}

pub async fn register(State(st): State<AppState>, headers: HeaderMap, body: Bytes) -> R<Response> {
    let mut kw = user_kwargs(&headers, &body)?;
    if !(has(&kw, "username") && has(&kw, "password") && has(&kw, "email")) {
        return fail(500); // register_user(username, password, email, **kwargs) without one of them
    }
    let password = text(take(&mut kw, "password")).unwrap_or_default();
    let hash = if password.is_empty() { None } else { Some(hash_password(&password)?) };
    let created = db_datetime(&utcnow());
    let updated = when(take(&mut kw, "updated_at")).unwrap_or_else(|| db_datetime(&utcnow()));
    let mut tx = begin(&st).await?;
    let ins = query("INSERT INTO users (username, email, password, created_at, updated_at, bio, image) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .bind(text(take(&mut kw, "username")))
        .bind(text(take(&mut kw, "email")))
        .bind(hash)
        .bind(created)
        .bind(updated)
        .bind(text(take(&mut kw, "bio")))
        .bind(text(take(&mut kw, "image")))
        .execute(&mut *tx)
        .await;
    let user_id = match ins {
        Ok(r) => r.last_insert_rowid(),
        Err(e) if db::is_integrity(&e) => return fail_usage(422, "User already registered"),
        Err(e) => return Err(e.into()),
    };
    query("INSERT INTO userprofile (user_id) VALUES (?)").bind(user_id).execute(&mut *tx).await?;
    tx.commit().await?;
    let mut c = st.db.acquire().await?;
    let Some(user) = db::user_by_id(&mut c, user_id).await? else { return fail(500) };
    Ok(json_response(200, &db::user_json(&user, &jwt::create_access_token(user_id, false))))
}

pub async fn login(State(st): State<AppState>, headers: HeaderMap, body: Bytes) -> R<Response> {
    let mut c = st.db.acquire().await?;
    optional(&mut c, &headers).await?;
    let mut kw = user_kwargs(&headers, &body)?;
    if !(has(&kw, "email") && has(&kw, "password")) {
        return fail(500); // login_user(email, password, **kwargs)
    }
    let email = text(take(&mut kw, "email")).unwrap_or_default();
    let password = text(take(&mut kw, "password")).unwrap_or_default();
    if let Some(user) = db::user_by(&mut c, "email", &email).await? {
        if check_password(&user.password, &password)? {
            return Ok(json_response(200, &db::user_json(&user, &jwt::create_access_token(user.id, true))));
        }
    }
    fail_usage(404, "User not found")
}

pub async fn current_user(State(st): State<AppState>, headers: HeaderMap) -> R<Response> {
    let mut c = st.db.acquire().await?;
    let v = required(&mut c, &headers).await?;
    // `request.headers.environ['HTTP_AUTHORIZATION'].split('Token ')[1]`
    let h: String = headers.get("authorization").map(|v| v.as_bytes().iter().map(|&b| b as char).collect()).unwrap_or_default();
    let Some(token) = h.split("Token ").nth(1) else { return fail(500) };
    Ok(json_response(200, &db::user_json(&v.user, token)))
}

pub async fn update_user(State(st): State<AppState>, headers: HeaderMap, body: Bytes) -> R<Response> {
    let mut tx = begin(&st).await?;
    let v = required(&mut tx, &headers).await?;
    let mut kw = user_kwargs(&headers, &body)?;
    let mut sets: Vec<(&str, Option<String>)> = Vec::new();
    let mut hash = None;
    if let Some(pw) = text(take(&mut kw, "password")) {
        if !pw.is_empty() {
            hash = Some(hash_password(&pw)?);
        }
    }
    if take(&mut kw, "updated_at").is_some() {
        sets.push(("updated_at", Some(v.user.created_at.clone()))); // the original resets it to created_at
    }
    for (attr, l) in kw {
        if let Loaded::Str(s) = l {
            sets.push((attr, Some(s)));
        }
    }
    if !sets.is_empty() || hash.is_some() {
        let mut cols: Vec<String> = sets.iter().map(|(a, _)| format!("{a}=?")).collect();
        if hash.is_some() {
            cols.push("password=?".into());
        }
        let sql = format!("UPDATE users SET {} WHERE users.id = ?", cols.join(", "));
        let mut q = query(&sql);
        for (_, val) in &sets {
            q = q.bind(val.clone());
        }
        if let Some(h) = hash {
            q = q.bind(h);
        }
        q.bind(v.user.id).execute(&mut *tx).await?; // a taken username or email is an unhandled IntegrityError: 500
    }
    let Some(user) = db::user_by_id(&mut tx, v.user.id).await? else { return fail(500) };
    tx.commit().await?;
    Ok(json_response(200, &db::user_json(&user, ""))) // update_user never sets user.token: the class default ''
}

async fn user_or_404(c: &mut Conn, username: &str) -> R<db::User> {
    match db::user_by(c, "username", username).await? {
        Some(u) => Ok(u),
        None => fail_usage(404, "User not found"),
    }
}

async fn profile_reply(c: &mut Conn, user: &db::User, viewer: Option<&Viewer>) -> R<Response> {
    Ok(json_response(200, &json!({ "profile": db::profile_json(c, user, viewer).await? })))
}

pub async fn get_profile(State(st): State<AppState>, headers: HeaderMap, uri: Uri) -> R<Response> {
    let mut c = st.db.acquire().await?;
    let v = optional(&mut c, &headers).await?;
    let user = user_or_404(&mut c, &seg(&uri, 3)).await?;
    profile_reply(&mut c, &user, v.as_ref()).await
}

pub async fn follow(State(st): State<AppState>, headers: HeaderMap, uri: Uri) -> R<Response> {
    let mut tx = begin(&st).await?;
    let v = required(&mut tx, &headers).await?;
    let user = user_or_404(&mut tx, &seg(&uri, 3)).await?;
    let other = db::profile_id_of(&mut tx, user.id).await?;
    if let (Some(me), Some(other)) = (v.profile_id, other) {
        if me != other && !db::is_following(&mut tx, me, other).await? {
            query("INSERT INTO followers_assoc (follower, followed_by) VALUES (?, ?)").bind(me).bind(other).execute(&mut *tx).await?;
        }
    }
    tx.commit().await?;
    let mut c = st.db.acquire().await?;
    profile_reply(&mut c, &user, Some(&v)).await
}

pub async fn unfollow(State(st): State<AppState>, headers: HeaderMap, uri: Uri) -> R<Response> {
    let mut tx = begin(&st).await?;
    let v = required(&mut tx, &headers).await?;
    let user = user_or_404(&mut tx, &seg(&uri, 3)).await?;
    let other = db::profile_id_of(&mut tx, user.id).await?;
    if let (Some(me), Some(other)) = (v.profile_id, other) {
        if me != other && db::is_following(&mut tx, me, other).await? {
            query("DELETE FROM followers_assoc WHERE followers_assoc.follower = ? AND followers_assoc.followed_by = ?")
                .bind(me)
                .bind(other)
                .execute(&mut *tx)
                .await?;
        }
    }
    tx.commit().await?;
    let mut c = st.db.acquire().await?;
    profile_reply(&mut c, &user, Some(&v)).await
}

/// `use_kwargs({...})` for query arguments: each field from the query string first, then from a JSON body (read only
/// when a field is not in the query, so only then can bad JSON answer 400). Values are loaded as marshmallow would.
fn page_args(uri: &Uri, headers: &HeaderMap, raw: &[u8], fields: &[(&'static str, Kind)]) -> R<Vec<(&'static str, Loaded)>> {
    let pairs = query_pairs(uri.query());
    let mut body: Option<Option<Value>> = None;
    let mut found: Map<String, Value> = Map::new();
    for (name, _) in fields {
        if let Some((_, v)) = pairs.iter().find(|(k, _)| k == name) {
            found.insert((*name).into(), Value::String(v.clone()));
            continue;
        }
        if body.is_none() {
            body = Some(json_body(headers, raw)?);
        }
        if let Some(Some(Value::Object(m))) = &body {
            if let Some(v) = m.get(*name) {
                found.insert((*name).into(), v.clone());
            }
        }
    }
    let spec: Vec<(&str, &'static str, Kind)> = fields.iter().map(|(n, k)| (*n, *n, *k)).collect();
    let mut errors = false;
    let kw = load(&found, &spec, &mut errors);
    if errors {
        return Err(invalid());
    }
    Ok(kw)
}

fn int_or(kw: &mut Kw, name: &str, default: i64) -> R<i64> {
    match take(kw, name) {
        Some(Loaded::Int(PyInt::Small(i))) => Ok(i),
        Some(Loaded::Int(PyInt::Big)) => fail(500),
        _ => Ok(default),
    }
}

async fn articles_reply(c: &mut Conn, rows: Vec<db::Article>, viewer: Option<&Viewer>) -> R<Response> {
    let mut seen = std::collections::HashSet::new();
    let mut out = Vec::new();
    for a in rows {
        if seen.insert(a.id) {
            out.push(db::article_json(c, &a, viewer).await?); // Query.all() returns each entity once
        }
    }
    let n = out.len();
    Ok(json_response(200, &json!({ "articles": out, "articlesCount": n })))
}

pub async fn list_articles(State(st): State<AppState>, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    let mut c = st.db.acquire().await?;
    let v = optional(&mut c, &headers).await?;
    let fields = [("tag", Kind::Str), ("author", Kind::Str), ("favorited", Kind::Str), ("limit", Kind::Int), ("offset", Kind::Int)];
    let mut kw = page_args(&uri, &headers, &body, &fields)?;
    let tag = text(take(&mut kw, "tag")).filter(|s| !s.is_empty());
    let author = text(take(&mut kw, "author")).filter(|s| !s.is_empty());
    let favorited = text(take(&mut kw, "favorited")).filter(|s| !s.is_empty());
    let limit = int_or(&mut kw, "limit", 20)?;
    let offset = int_or(&mut kw, "offset", 0)?;
    if author.is_some() && favorited.is_some() {
        return fail(500); // the original joins userprofile twice without an alias: a SQL error
    }
    // The FROM clause and the filters in the order SQLAlchemy writes them for `Article.query` and its joins.
    let from = if author.is_some() {
        "FROM article JOIN userprofile ON userprofile.id = article.author_id JOIN users ON users.id = userprofile.user_id"
    } else if favorited.is_some() {
        // `filter(User.username == favorited)` on a table it never joined: a cross join with users
        "FROM users, article JOIN favoritor_assoc AS favoritor_assoc_1 ON article.id = favoritor_assoc_1.favorited_article JOIN userprofile ON userprofile.id = favoritor_assoc_1.favoriter"
    } else {
        "FROM article"
    };
    let mut conds = Vec::new();
    let mut binds: Vec<String> = Vec::new();
    if let Some(t) = tag {
        conds.push("EXISTS (SELECT 1 FROM tag_assoc, tags WHERE article.id = tag_assoc.article AND tags.id = tag_assoc.tag AND tags.tagname = ?)");
        binds.push(t);
    }
    if let Some(a) = author.or(favorited) {
        conds.push("users.username = ?");
        binds.push(a);
    }
    let wh = if conds.is_empty() { String::new() } else { format!(" WHERE {}", conds.join(" AND ")) };
    let sql = format!("SELECT {} {from}{wh} LIMIT ? OFFSET ?", db::ARTICLE_COLS);
    let mut q = query(&sql);
    for b in &binds {
        q = q.bind(b.clone());
    }
    let rows = q.bind(limit).bind(offset).fetch_all(&mut *c).await?.iter().map(db::article_of).collect::<Result<Vec<_>, _>>()?;
    articles_reply(&mut c, rows, v.as_ref()).await
}

pub async fn feed(State(st): State<AppState>, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    let mut c = st.db.acquire().await?;
    required(&mut c, &headers).await?;
    let mut kw = page_args(&uri, &headers, &body, &[("limit", Kind::Int), ("offset", Kind::Int)])?;
    int_or(&mut kw, "limit", 20)?;
    int_or(&mut kw, "offset", 0)?;
    // `Article.query.join(current_user.profile.follows)` joins a query object: the original fails on every call
    fail(500)
}

const ARTICLE_SPEC: &[(&str, &str, Kind)] = &[
    ("slug", "slug", Kind::Str),
    ("title", "title", Kind::Str),
    ("description", "description", Kind::Str),
    ("createdAt", "createdAt", Kind::DateTime),
    ("body", "body", Kind::Str),
    ("tagList", "tagList", Kind::StrList),
];

/// `use_kwargs(article_schema)` or `comment_schema`: the envelope, the nested fields, then the loaded values.
fn envelope_kwargs(headers: &HeaderMap, raw: &[u8], key: &str, spec: &[(&str, &'static str, Kind)]) -> R<Kw> {
    let data = envelope(headers, raw, key)?;
    let mut errors = false;
    nested(&data, "author", &mut errors)?;
    nested(&data, key, &mut errors)?;
    let kw = load(&data, spec, &mut errors);
    if errors {
        return Err(invalid());
    }
    Ok(kw)
}

async fn article_reply(c: &mut Conn, id: i64, viewer: Option<&Viewer>) -> R<Response> {
    let Some(a) = db::article_by_id(c, id).await? else { return fail(500) };
    Ok(json_response(200, &json!({ "article": db::article_json(c, &a, viewer).await? })))
}

pub async fn create_article(State(st): State<AppState>, headers: HeaderMap, body: Bytes) -> R<Response> {
    let mut tx = begin(&st).await?;
    let v = required(&mut tx, &headers).await?;
    let mut kw = envelope_kwargs(&headers, &body, "article", ARTICLE_SPEC)?;
    let allowed = ["body", "title", "description", "tagList"];
    if !(has(&kw, "body") && has(&kw, "title") && has(&kw, "description")) || kw.iter().any(|(a, _)| !allowed.contains(a)) {
        return fail(500); // make_article(body, title, description, tagList=None) called with other arguments
    }
    let title = text(take(&mut kw, "title")).unwrap_or_default();
    let tags = match take(&mut kw, "tagList") {
        Some(Loaded::StrList(t)) => t,
        _ => Vec::new(),
    };
    let ins = query(r#"INSERT INTO article (slug, title, description, body, "createdAt", "updatedAt", author_id) VALUES (?, ?, ?, ?, ?, ?, ?)"#)
        .bind(slugify(&title))
        .bind(&title)
        .bind(text(take(&mut kw, "description")))
        .bind(text(take(&mut kw, "body")))
        .bind(db_datetime(&utcnow()))
        .bind(db_datetime(&utcnow()))
        .bind(v.profile_id)
        .execute(&mut *tx)
        .await?; // a taken slug is an unhandled IntegrityError: 500
    let article_id = ins.last_insert_rowid();
    let mut linked: Vec<i64> = Vec::new();
    for name in tags {
        let found = query("SELECT tags.id AS tags_id, tags.tagname AS tags_tagname FROM tags WHERE tags.tagname = ? LIMIT ? OFFSET ?")
            .bind(&name)
            .bind(1i64)
            .bind(0i64)
            .fetch_optional(&mut *tx)
            .await?;
        let tag_id: i64 = match found {
            Some(r) => r.try_get("tags_id")?,
            None => query("INSERT INTO tags (tagname) VALUES (?)").bind(&name).execute(&mut *tx).await?.last_insert_rowid(),
        };
        if !linked.contains(&tag_id) {
            linked.push(tag_id); // Article.add_tag: a tag already in the list is not added again
        }
    }
    for tag_id in linked {
        query("INSERT INTO tag_assoc (tag, article) VALUES (?, ?)").bind(tag_id).bind(article_id).execute(&mut *tx).await?;
    }
    tx.commit().await?;
    let mut c = st.db.acquire().await?;
    article_reply(&mut c, article_id, Some(&v)).await
}

pub async fn update_article(State(st): State<AppState>, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    update_article_slug(st, headers, seg(&uri, 3), body).await
}

/// `PUT /api/articles/<slug>`; also reached as `PUT /api/articles/feed` (Werkzeug falls through to `<slug>`).
pub async fn update_article_slug(st: AppState, headers: HeaderMap, slug: String, body: Bytes) -> R<Response> {
    let mut tx = begin(&st).await?;
    let v = required(&mut tx, &headers).await?;
    let mut kw = envelope_kwargs(&headers, &body, "article", ARTICLE_SPEC)?;
    if has(&kw, "slug") {
        return fail(500); // update_article(slug, **kwargs) got slug twice
    }
    let Some(a) = db::article_by_slug_and_author(&mut tx, &slug, v.profile_id).await? else {
        return fail_usage(404, "Article not found");
    };
    let tag_list = take(&mut kw, "tagList");
    if let Some(Loaded::StrList(t)) = &tag_list {
        if !t.is_empty() {
            return fail(500); // plain strings assigned to the tagList relationship
        }
        query("DELETE FROM tag_assoc WHERE tag_assoc.article = ?").bind(a.id).execute(&mut *tx).await?;
    }
    let mut cols: Vec<String> = Vec::new();
    let mut vals: Vec<Option<String>> = Vec::new();
    for (attr, l) in kw {
        cols.push(format!("\"{attr}\"=?"));
        vals.push(match l {
            Loaded::Str(s) => Some(s),
            Loaded::DateTime(d) => Some(db_datetime(&d)),
            _ => None,
        });
    }
    cols.push("\"updatedAt\"=?".into());
    vals.push(Some(db_datetime(&utcnow())));
    let sql = format!("UPDATE article SET {} WHERE article.id = ?", cols.join(", "));
    let mut q = query(&sql);
    for val in vals {
        q = q.bind(val);
    }
    q.bind(a.id).execute(&mut *tx).await?;
    tx.commit().await?;
    let mut c = st.db.acquire().await?;
    article_reply(&mut c, a.id, Some(&v)).await
}

pub async fn delete_article(State(st): State<AppState>, headers: HeaderMap, uri: Uri) -> R<Response> {
    delete_article_slug(st, headers, seg(&uri, 3)).await
}

pub async fn delete_article_slug(st: AppState, headers: HeaderMap, slug: String) -> R<Response> {
    let mut tx = begin(&st).await?;
    let v = required(&mut tx, &headers).await?;
    let Some(a) = db::article_by_slug_and_author(&mut tx, &slug, v.profile_id).await? else {
        return fail(500); // article.delete() on None
    };
    let comments: i64 = query("SELECT count(*) FROM comment WHERE comment.article_id = ?").bind(a.id).fetch_one(&mut *tx).await?.try_get(0)?;
    if comments > 0 {
        return fail(500); // the ORM sets comment.article_id (NOT NULL) to NULL first, and that fails
    }
    query("DELETE FROM tag_assoc WHERE tag_assoc.article = ?").bind(a.id).execute(&mut *tx).await?;
    query("DELETE FROM favoritor_assoc WHERE favoritor_assoc.favorited_article = ?").bind(a.id).execute(&mut *tx).await?;
    query("DELETE FROM article WHERE article.id = ?").bind(a.id).execute(&mut *tx).await?;
    tx.commit().await?;
    Ok(empty_200())
}

pub async fn get_article(State(st): State<AppState>, headers: HeaderMap, uri: Uri) -> R<Response> {
    let mut c = st.db.acquire().await?;
    let v = optional(&mut c, &headers).await?;
    let Some(a) = db::article_by_slug(&mut c, &seg(&uri, 3)).await? else { return fail_usage(404, "Article not found") };
    Ok(json_response(200, &json!({ "article": db::article_json(&mut c, &a, v.as_ref()).await? })))
}

pub async fn favorite(State(st): State<AppState>, headers: HeaderMap, uri: Uri) -> R<Response> {
    let mut tx = begin(&st).await?;
    let v = required(&mut tx, &headers).await?;
    let Some(a) = db::article_by_slug(&mut tx, &seg(&uri, 3)).await? else { return fail_usage(404, "Article not found") };
    if !db::has_any_favorite(&mut tx, v.profile_id).await? {
        query("INSERT INTO favoritor_assoc (favoriter, favorited_article) VALUES (?, ?)").bind(v.profile_id).bind(a.id).execute(&mut *tx).await?;
    }
    tx.commit().await?;
    let mut c = st.db.acquire().await?;
    article_reply(&mut c, a.id, Some(&v)).await
}

pub async fn unfavorite(State(st): State<AppState>, headers: HeaderMap, uri: Uri) -> R<Response> {
    let mut tx = begin(&st).await?;
    let v = required(&mut tx, &headers).await?;
    let Some(a) = db::article_by_slug(&mut tx, &seg(&uri, 3)).await? else { return fail_usage(404, "Article not found") };
    if db::has_any_favorite(&mut tx, v.profile_id).await? {
        let r = query("DELETE FROM favoritor_assoc WHERE favoritor_assoc.favoriter = ? AND favoritor_assoc.favorited_article = ?")
            .bind(v.profile_id)
            .bind(a.id)
            .execute(&mut *tx)
            .await?;
        if r.rows_affected() == 0 {
            return fail(500); // the ORM's DELETE of a pair that is not there: StaleDataError
        }
    }
    tx.commit().await?;
    let mut c = st.db.acquire().await?;
    article_reply(&mut c, a.id, Some(&v)).await
}

pub async fn tags(State(st): State<AppState>) -> R<Response> {
    let mut c = st.db.acquire().await?;
    let names: Vec<Option<String>> = query("SELECT tags.id AS tags_id, tags.tagname AS tags_tagname FROM tags")
        .fetch_all(&mut *c)
        .await?
        .iter()
        .map(|r| r.try_get("tags_tagname"))
        .collect::<Result<_, _>>()?;
    Ok(json_response(200, &json!({ "tags": names })))
}

pub async fn list_comments(State(st): State<AppState>, uri: Uri) -> R<Response> {
    let mut c = st.db.acquire().await?;
    let Some(a) = db::article_by_slug(&mut c, &seg(&uri, 3)).await? else { return fail_usage(404, "Article not found") };
    let sql = format!("SELECT {} FROM comment WHERE ? = comment.article_id", db::COMMENT_COLS);
    let rows = query(&sql).bind(a.id).fetch_all(&mut *c).await?.iter().map(db::comment_of).collect::<Result<Vec<_>, _>>()?;
    let mut out = Vec::new();
    for cm in rows {
        out.push(db::comment_json(&mut c, &cm, None).await?); // no jwt decorator: current_user is None
    }
    Ok(json_response(200, &json!({ "comments": out })))
}

const COMMENT_SPEC: &[(&str, &str, Kind)] = &[("createdAt", "createdAt", Kind::DateTime), ("body", "body", Kind::Str), ("id", "id", Kind::Int)];

pub async fn create_comment(State(st): State<AppState>, headers: HeaderMap, uri: Uri, body: Bytes) -> R<Response> {
    let mut tx = begin(&st).await?;
    let v = required(&mut tx, &headers).await?;
    let mut kw = envelope_kwargs(&headers, &body, "comment", COMMENT_SPEC)?;
    if !has(&kw, "body") {
        return fail(500); // make_comment_on_article(slug, body, **kwargs)
    }
    let Some(a) = db::article_by_slug(&mut tx, &seg(&uri, 3)).await? else { return fail_usage(404, "Article not found") };
    let id = match take(&mut kw, "id") {
        Some(Loaded::Int(PyInt::Small(i))) => Some(i),
        Some(_) => return fail(500),
        None => None,
    };
    let created = when(take(&mut kw, "createdAt")).unwrap_or_else(|| db_datetime(&utcnow()));
    let body_text = text(take(&mut kw, "body"));
    let (sql, with_id) = match id {
        Some(_) => (r#"INSERT INTO comment (id, body, "createdAt", "updatedAt", author_id, article_id) VALUES (?, ?, ?, ?, ?, ?)"#, true),
        None => (r#"INSERT INTO comment (body, "createdAt", "updatedAt", author_id, article_id) VALUES (?, ?, ?, ?, ?)"#, false),
    };
    let mut q = query(sql);
    if with_id {
        q = q.bind(id);
    }
    let r = q.bind(body_text).bind(created).bind(db_datetime(&utcnow())).bind(v.profile_id).bind(a.id).execute(&mut *tx).await?;
    let comment_id = r.last_insert_rowid();
    tx.commit().await?;
    let mut c = st.db.acquire().await?;
    let sql = format!("SELECT {} FROM comment WHERE comment.id = ?", db::COMMENT_COLS);
    let Some(row) = query(&sql).bind(comment_id).fetch_optional(&mut *c).await? else { return fail(500) };
    let cm = db::comment_of(&row)?;
    Ok(json_response(200, &json!({ "comment": db::comment_json(&mut c, &cm, Some(&v)).await? })))
}

pub async fn delete_comment(State(st): State<AppState>, headers: HeaderMap, uri: Uri) -> R<Response> {
    let mut tx = begin(&st).await?;
    let v = required(&mut tx, &headers).await?;
    let Some(a) = db::article_by_slug(&mut tx, &seg(&uri, 3)).await? else { return fail_usage(404, "Article not found") };
    let cid = seg(&uri, 5);
    let sql = format!("SELECT {} FROM comment WHERE ? = comment.article_id AND comment.id = ? AND ? = comment.author_id LIMIT ? OFFSET ?", db::COMMENT_COLS);
    let found = query(&sql).bind(a.id).bind(&cid).bind(v.profile_id).bind(1i64).bind(0i64).fetch_optional(&mut *tx).await?;
    let Some(row) = found else { return fail(500) }; // comment.delete() on None
    let id: i64 = row.try_get("comment_id")?;
    query("DELETE FROM comment WHERE comment.id = ?").bind(id).execute(&mut *tx).await?;
    tx.commit().await?;
    Ok(empty_200())
}

/// `PUT` and `DELETE /api/articles/feed`: the feed rule has GET only, so Werkzeug matches `<slug>` with `feed`.
pub async fn update_feed_slug(State(st): State<AppState>, headers: HeaderMap, body: Bytes) -> R<Response> {
    update_article_slug(st, headers, "feed".into(), body).await
}

pub async fn delete_feed_slug(State(st): State<AppState>, headers: HeaderMap) -> R<Response> {
    delete_article_slug(st, headers, "feed".into()).await
}
