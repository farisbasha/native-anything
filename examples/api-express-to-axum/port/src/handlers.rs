//! The original's controllers, statement for statement. Each handler keeps the order in which the Express code
//! read the body, checked the user, queried and wrote, because that order decides which error a bad request gets
//! and what is already written when it fails (the original has no transactions).

use crate::auth::{LoggedUser, MaybeUser};
use crate::db::{self, as_param, iso, lit, now, string_violations, where_eq, Article, ListQuery, User, USER_COLS, USER_COLS_NO_EMAIL};
use crate::errors::{json, AppError, R};
use crate::express::{JsBody, Seg};
use crate::js::{self, destructure_err, nullish, parse_int, prop, read_err, to_number, truthy, Q};
use crate::jwt;
use crate::AppState;
use axum::extract::{RawQuery, State};
use axum::http::{Method, StatusCode};
use axum::response::Response;
use axum::Extension;
use serde_json::{json, Map, Value};
use sqlx_core::row::Row;

fn ok(v: Value) -> R<Response> {
    Ok(json(StatusCode::OK, v))
}

fn me(u: &Option<LoggedUser>) -> R<&LoggedUser> {
    u.as_ref().ok_or(AppError::Unauthorized)
}

/// `req.body` must not be undefined before `req.body.<key>` is read.
fn body_or<'a>(b: &'a Option<Value>, key: &str) -> R<&'a Value> {
    b.as_ref().ok_or_else(|| AppError::js(read_err("undefined", key)))
}

/// helpers.slugify: trim, lower case, every non-word UTF-16 unit (and `_`) becomes "-".
fn slugify(title: &Value) -> R<String> {
    let Value::String(s) = title else { return Err(AppError::js("string.trim is not a function")) };
    let mut out = String::new();
    for c in js::trim(s).to_lowercase().chars() {
        if c.is_ascii_alphanumeric() {
            out.push(c);
        } else {
            for _ in 0..c.len_utf16() {
                out.push('-');
            }
        }
    }
    Ok(out)
}

/// helper/bcrypt.js bcryptHash: node bcrypt's argument checks, then cost 10.
fn bcrypt_hash(pw: Option<&Value>) -> R<String> {
    match pw {
        None | Some(Value::Null) => Err(AppError::js("data and salt arguments required")),
        Some(Value::String(s)) => bcrypt::hash(s, 10).map_err(|e| AppError::js(e.to_string())),
        Some(_) => Err(AppError::js(
            "data must be a string or Buffer and salt must either be a salt string or a number of rounds",
        )),
    }
}

fn bcrypt_compare(pw: Option<&Value>, hash: Option<&str>) -> R<bool> {
    match (pw, hash) {
        (None | Some(Value::Null), _) | (_, None) => Err(AppError::js("data and hash arguments required")),
        (Some(Value::String(s)), Some(h)) => Ok(bcrypt::verify(s, h).unwrap_or(false)),
        _ => Err(AppError::js("data and hash must be strings")),
    }
}

/// helpers.appendFollowers for a user: `following` (false without a logged user) and `followersCount`.
async fn profile_json(st: &AppState, u: &User, viewer: Option<i32>) -> R<Map<String, Value>> {
    let following = db::has_follower(&st.db, u.id, viewer).await?;
    let count = db::count_followers(&st.db, u.id).await?;
    let mut m = u.public();
    m.insert("following".into(), Value::Bool(viewer.is_some() && following));
    m.insert("followersCount".into(), Value::from(count));
    Ok(m)
}

/// helpers.appendFollowers for an article or comment whose include brought `author`. Without an author the original
/// fell into the branch for users and called a method articles do not have.
async fn author_json(st: &AppState, author: Option<&User>, user_id: Option<i32>, viewer: Option<i32>) -> R<Value> {
    let Some(a) = author else { return Err(AppError::js("toAppend.hasFollower is not a function")) };
    // getAuthor() loads the author again by userId; the include already holds the same row
    let id = user_id.unwrap_or(a.id);
    let following = db::has_follower(&st.db, id, viewer).await?;
    let count = db::count_followers(&st.db, id).await?;
    let mut m = a.public();
    m.insert("following".into(), Value::Bool(viewer.is_some() && following));
    m.insert("followersCount".into(), Value::from(count));
    Ok(Value::Object(m))
}

/// The article answer: its fields, tagList, author (with follow data) and favorites.
async fn article_json(st: &AppState, a: &Article, tags: Value, viewer: Option<i32>, fields: Map<String, Value>) -> R<Value> {
    let author = author_json(st, a.author.as_ref(), a.user_id, viewer).await?;
    let favorited = db::has_favorite(&st.db, a.id, viewer).await?;
    let favorites = db::count_favorites(&st.db, a.id).await?;
    let mut m = fields;
    m.insert("tagList".into(), tags);
    m.insert("author".into(), author);
    m.insert("favorited".into(), Value::Bool(viewer.is_some() && favorited));
    m.insert("favoritesCount".into(), Value::from(favorites));
    Ok(Value::Object(m))
}

fn strs(v: &[String]) -> Value {
    Value::Array(v.iter().map(|s| Value::from(s.as_str())).collect())
}

pub async fn root() -> R<Response> {
    ok(json!({ "status": "API is running on /api" }))
}

// ---- users.js -------------------------------------------------------------------------------------------------

pub async fn sign_up(State(st): State<AppState>, Extension(JsBody(b)): Extension<JsBody>) -> R<Response> {
    let body = body_or(&b, "user")?;
    let user = prop(body, "user");
    if let Some(n) = nullish(user) {
        return Err(AppError::js(destructure_err("username", "req.body.user", n)));
    }
    let user = user.unwrap();
    let (username, email, bio, image, password) =
        (prop(user, "username"), prop(user, "email"), prop(user, "bio"), prop(user, "image"), prop(user, "password"));
    if !truthy(username) {
        return Err(AppError::required("A username"));
    }
    if !truthy(email) {
        return Err(AppError::required("An email"));
    }
    if !truthy(password) {
        return Err(AppError::required("A password"));
    }
    let cond = where_eq(r#""User"."email""#, "email", email)?;
    if db::user_where(&st.db, USER_COLS, &cond).await?.is_some() {
        return Err(AppError::taken("Email", "try logging in"));
    }
    let hash = bcrypt_hash(password)?;
    // Sequelize leaves undefined attributes out of the INSERT
    let mut cols = vec!["\"email\"", "\"username\""];
    let mut vals: Vec<Option<String>> = vec![as_param(email.unwrap()), as_param(username.unwrap())];
    let mut checks = vec![("email", email.unwrap()), ("username", username.unwrap())];
    if let Some(v) = bio {
        cols.push("\"bio\"");
        vals.push(as_param(v));
        checks.push(("bio", v));
    }
    if let Some(v) = image {
        cols.push("\"image\"");
        vals.push(as_param(v));
        checks.push(("image", v));
    }
    string_violations(&checks)?;
    cols.push("\"password\"");
    vals.push(Some(hash));
    let t = now();
    let n = vals.len();
    let sql = format!(
        r#"INSERT INTO "Users" ("id",{},"createdAt","updatedAt") VALUES (DEFAULT,{}) RETURNING {USER_COLS};"#,
        cols.join(","),
        (1..=n + 2).map(|i| format!("${i}")).collect::<Vec<_>>().join(",")
    );
    let mut q = sqlx_core::query::query(&sql);
    for v in vals {
        q = q.bind(v);
    }
    let row = q.bind(t).bind(t).fetch_one(&st.db).await?;
    let u = User::from_row(&row, "")?;
    let email_db: Option<String> = row.try_get("email")?;
    let token = jwt::sign(Some(&json!(u.username)), Some(&json!(email_db)));
    let mut m = Map::new();
    m.insert("email".into(), json!(email_db));
    m.extend(u.public());
    m.insert("token".into(), Value::from(token));
    Ok(json(StatusCode::CREATED, json!({ "user": m })))
}

pub async fn sign_in(State(st): State<AppState>, Extension(JsBody(b)): Extension<JsBody>) -> R<Response> {
    let Some(body) = b.as_ref() else {
        return Err(AppError::js(destructure_err("user", "req.body", "undefined")));
    };
    let user = prop(body, "user");
    if let Some(n) = nullish(user) {
        return Err(AppError::js(read_err(n, "email")));
    }
    let user = user.unwrap();
    let email = prop(user, "email");
    let cond = where_eq(r#""User"."email""#, "email", email)?;
    let Some(existing) = db::user_where(&st.db, USER_COLS, &cond).await? else {
        return Err(AppError::NotFound("Email", "sign in first"));
    };
    if !bcrypt_compare(prop(user, "password"), existing.password.as_deref())? {
        return Err(AppError::Validation("Wrong email/password combination".into()));
    }
    // the token is signed from the request's user, not from the row
    let token = jwt::sign(prop(user, "username"), email);
    let mut m = Map::new();
    m.insert("email".into(), json!(existing.email.clone().flatten()));
    m.extend(existing.public());
    m.insert("token".into(), Value::from(token));
    ok(json!({ "user": m }))
}

// ---- user.js ---------------------------------------------------------------------------------------------------

pub async fn current_user(MaybeUser(u): MaybeUser) -> R<Response> {
    let me = me(&u)?;
    let mut m = me.user.public();
    m.insert("token".into(), Value::from(me.token.clone()));
    m.insert("email".into(), me.token_email.clone().unwrap_or(Value::Null));
    ok(json!({ "user": m }))
}

pub async fn update_user(
    State(st): State<AppState>,
    MaybeUser(u): MaybeUser,
    Extension(JsBody(b)): Extension<JsBody>,
) -> R<Response> {
    let me = me(&u)?;
    let Some(body) = b.as_ref() else {
        return Err(AppError::js(destructure_err("user", "req.body", "undefined")));
    };
    let user = prop(body, "user");
    if let Some(n) = nullish(user) {
        return Err(AppError::js(read_err(n, "password")));
    }
    let user = user.unwrap();
    let password = prop(user, "password");
    // Object.entries(user): every key but password is assigned to the model. Only the user attributes reach the row
    // and the answer; other keys (and id, createdAt, updatedAt, which this port does not follow) are left alone.
    let mut set: Vec<(&'static str, Value)> = Vec::new();
    if let Value::Object(m) = user {
        for (k, v) in m {
            let attr = match k.as_str() {
                "email" => "email",
                "username" => "username",
                "bio" => "bio",
                "image" => "image",
                _ => continue,
            };
            set.retain(|(a, _)| *a != attr);
            set.push((attr, v.clone()));
        }
    }
    // `password !== undefined || password !== ""` is always true: the hash runs even without a password
    let hash = bcrypt_hash(password)?;
    let current = |a: &str| -> Value {
        match a {
            "username" => json!(me.user.username),
            "bio" => json!(me.user.bio),
            "image" => json!(me.user.image),
            _ => Value::Null,
        }
    };
    // changed attributes, in the model's attribute order; email was never loaded, so it always counts as changed
    let order = ["email", "username", "bio", "image"];
    let mut changed: Vec<(&str, &Value)> = Vec::new();
    for a in order {
        if let Some((_, v)) = set.iter().find(|(x, _)| *x == a) {
            if a == "email" || *v != current(a) {
                changed.push((a, v));
            }
        }
    }
    string_violations(&changed)?;
    let mut cols: Vec<String> = changed.iter().map(|(a, _)| format!("\"{a}\"")).collect();
    cols.push("\"password\"".into());
    cols.push("\"updatedAt\"".into());
    let assigns: Vec<String> = cols.iter().enumerate().map(|(i, c)| format!("{c}=${}", i + 1)).collect();
    let sql = format!(r#"UPDATE "Users" SET {} WHERE "id" = ${}"#, assigns.join(","), cols.len() + 1);
    let mut q = sqlx_core::query::query(&sql);
    for (_, v) in &changed {
        q = q.bind(as_param(v));
    }
    q.bind(hash).bind(now()).bind(me.user.id).execute(&st.db).await?;
    let mut m = me.user.public();
    for (a, v) in &set {
        if *a != "email" {
            m.insert((*a).into(), v.clone());
        }
    }
    m.insert("token".into(), Value::from(me.token.clone()));
    if let Some((_, v)) = set.iter().find(|(a, _)| *a == "email") {
        m.insert("email".into(), v.clone());
    }
    ok(json!({ "user": m }))
}

// ---- articles.js -----------------------------------------------------------------------------------------------

struct Paging {
    limit: f64,
    offset: f64,
}

/// `{ limit = 3, offset = 0 } = req.query`, then `limit: parseInt(limit), offset: offset * limit`.
fn paging(q: &[(String, Q)]) -> Paging {
    let lim = js::query_get(q, "limit");
    let off = js::query_get(q, "offset");
    let limit = lim.map(|l| parse_int(&l.js_string())).unwrap_or(3.0);
    let lim_num = lim.map(|l| to_number(&l.js_string())).unwrap_or(3.0);
    let off_num = off.map(|o| to_number(&o.js_string())).unwrap_or(0.0);
    Paging { limit, offset: off_num * lim_num }
}

async fn list_answer(st: &AppState, rows: Vec<Article>, count: i64, viewer: Option<i32>) -> R<Response> {
    let mut out = Vec::new();
    for a in &rows {
        let tags = db::tag_list(&st.db, a.id).await?;
        out.push(article_json(st, a, strs(&tags), viewer, a.base_json()).await?);
    }
    ok(json!({ "articles": out, "articlesCount": count }))
}

pub async fn all_articles(State(st): State<AppState>, MaybeUser(u): MaybeUser, RawQuery(raw): RawQuery) -> R<Response> {
    let q = js::parse_query(raw.as_deref());
    let viewer = u.as_ref().map(|l| l.user.id);
    let p = paging(&q);
    let pick = |k: &str| js::query_get(&q, k).filter(|v| v.truthy()).map(|v| v.js_string());
    let mut lq = ListQuery { feed: None, favorites_of: None, tag: pick("tag"), author: pick("author"), limit: p.limit, offset: p.offset };
    if let Some(fav) = pick("favorited") {
        let cond = format!(r#""User"."username" = {}"#, lit(&fav));
        let Some(user) = db::user_where(&st.db, USER_COLS, &cond).await? else {
            return Err(AppError::js(read_err("null", "getFavorites")));
        };
        lq.favorites_of = Some(user.id);
        let rows = db::list_articles(&st.db, &lq).await?;
        let count = db::count_user_favorites(&st.db, user.id).await?;
        return list_answer(&st, rows, count, viewer).await;
    }
    let rows = db::list_articles(&st.db, &lq).await?;
    let count = db::count_articles(&st.db, &lq).await?;
    list_answer(&st, rows, count, viewer).await
}

pub async fn create_article(
    State(st): State<AppState>,
    MaybeUser(u): MaybeUser,
    Extension(JsBody(b)): Extension<JsBody>,
) -> R<Response> {
    let me = me(&u)?;
    let body = body_or(&b, "article")?;
    let article = prop(body, "article");
    if let Some(n) = nullish(article) {
        return Err(AppError::js(destructure_err("title", "req.body.article", n)));
    }
    let article = article.unwrap();
    let (title, description, text, tag_list) =
        (prop(article, "title"), prop(article, "description"), prop(article, "body"), prop(article, "tagList"));
    if !truthy(title) {
        return Err(AppError::required("A title"));
    }
    if !truthy(description) {
        return Err(AppError::required("A description"));
    }
    if !truthy(text) {
        return Err(AppError::required("An article body"));
    }
    let (title, description, text) = (title.unwrap(), description.unwrap(), text.unwrap());
    let slug = slugify(title)?;
    if db::article_plain(&st.db, &slug).await?.is_some() {
        return Err(AppError::taken("Title", ""));
    }
    string_violations(&[("description", description), ("body", text)])?;
    let t = now();
    let row = sqlx_core::query::query(
        r#"INSERT INTO "Articles" ("id","slug","title","description","body","createdAt","updatedAt") VALUES (DEFAULT,$1,$2,$3,$4,$5,$6) RETURNING "id","slug","title","description","body","createdAt","updatedAt","userId";"#,
    )
    .bind(&slug)
    .bind(as_param(title))
    .bind(as_param(description))
    .bind(as_param(text))
    .bind(t)
    .bind(t)
    .fetch_one(&st.db)
    .await?;
    let id: i32 = row.try_get("id")?;
    // `for (const tag of tagList)`: no transaction, so a failure here leaves the article without author or tags
    let items: Vec<Value> = match tag_list {
        Some(Value::Array(a)) => a.clone(),
        Some(Value::String(s)) => s.chars().map(|c| Value::String(c.to_string())).collect(),
        _ => return Err(AppError::js("tagList is not iterable")),
    };
    for tag in &items {
        let raw = match tag {
            Value::String(s) => s,
            Value::Null => return Err(AppError::js(read_err("null", "trim"))),
            _ => return Err(AppError::js("tag.trim is not a function")),
        };
        let name = js::trim(raw);
        let found = sqlx_core::query::query(&format!(r#"SELECT "name" FROM "Tags" AS "Tag" WHERE "Tag"."name" = {};"#, lit(name)))
            .fetch_optional(&st.db)
            .await?;
        if found.is_some() {
            add_tag(&st, id, name).await?;
        } else if js::len16(raw) > 2 {
            sqlx_core::query::query(r#"INSERT INTO "Tags" ("name") VALUES ($1) RETURNING "name";"#).bind(name).fetch_one(&st.db).await?;
            add_tag(&st, id, name).await?;
        }
    }
    // article.setAuthor(loggedUser): not awaited in the original; it also moves updatedAt
    let t2 = now();
    sqlx_core::query::query(r#"UPDATE "Articles" SET "userId"=$1,"updatedAt"=$2 WHERE "id" = $3"#)
        .bind(me.user.id)
        .bind(t2)
        .bind(id)
        .execute(&st.db)
        .await?;
    let author = profile_json(&st, &me.user, Some(me.user.id)).await?;
    let favorited = db::has_favorite(&st.db, id, Some(me.user.id)).await?;
    let favorites = db::count_favorites(&st.db, id).await?;
    let created: db::Ts = row.try_get("createdAt")?;
    let mut m = Map::new();
    m.insert("slug".into(), json!(row.try_get::<Option<String>, _>("slug")?));
    m.insert("title".into(), json!(row.try_get::<Option<String>, _>("title")?));
    m.insert("description".into(), json!(row.try_get::<Option<String>, _>("description")?));
    m.insert("body".into(), json!(row.try_get::<Option<String>, _>("body")?));
    m.insert("updatedAt".into(), iso(&t2));
    m.insert("createdAt".into(), iso(&created));
    // the answer echoes the request's tagList as sent (untrimmed, short tags included)
    m.insert("tagList".into(), tag_list.cloned().unwrap_or(Value::Null));
    m.insert("author".into(), Value::Object(author));
    m.insert("favorited".into(), Value::Bool(favorited));
    m.insert("favoritesCount".into(), Value::from(favorites));
    Ok(json(StatusCode::CREATED, json!({ "article": m })))
}

/// `article.addTagList(tag)`: look for the pair first, insert when missing.
async fn add_tag(st: &AppState, article: i32, name: &str) -> R<()> {
    let exists = sqlx_core::query::query(&format!(
        r#"SELECT "articleId", "tagName" FROM "TagList" AS "TagList" WHERE "TagList"."articleId" = {article} AND "TagList"."tagName" IN ({});"#,
        lit(name)
    ))
    .fetch_optional(&st.db)
    .await?;
    if exists.is_none() {
        sqlx_core::query::query(&format!(
            r#"INSERT INTO "TagList" ("articleId","tagName") VALUES ({article},{}) RETURNING "articleId","tagName";"#,
            lit(name)
        ))
        .fetch_one(&st.db)
        .await?;
    }
    Ok(())
}

pub async fn articles_feed(State(st): State<AppState>, MaybeUser(u): MaybeUser, RawQuery(raw): RawQuery) -> R<Response> {
    let me = me(&u)?;
    let q = js::parse_query(raw.as_deref());
    let p = paging(&q);
    let following = sqlx_core::query::query(&format!(
        r#"SELECT "User"."id", "User"."email", "User"."username", "User"."bio", "User"."image", "User"."password", "User"."createdAt", "User"."updatedAt", "Followers"."userId" AS "Followers.userId", "Followers"."followerId" AS "Followers.followerId" FROM "Users" AS "User" INNER JOIN "Followers" AS "Followers" ON "User"."id" = "Followers"."userId" AND "Followers"."followerId" = {};"#,
        me.user.id
    ))
    .fetch_all(&st.db)
    .await?;
    let ids = following.iter().map(|r| r.try_get::<i32, _>("id")).collect::<Result<Vec<_>, _>>()?;
    let lq = ListQuery { feed: Some(ids), favorites_of: None, tag: None, author: None, limit: p.limit, offset: p.offset };
    let rows = db::list_articles(&st.db, &lq).await?;
    let count = db::count_articles(&st.db, &lq).await?;
    list_answer(&st, rows, count, Some(me.user.id)).await
}

pub async fn single_article(State(st): State<AppState>, Seg(slug): Seg<3>, MaybeUser(u): MaybeUser) -> R<Response> {
    let Some(a) = db::article_by_slug(&st.db, &slug, false).await? else {
        return Err(AppError::NotFound("Article", ""));
    };
    let viewer = u.as_ref().map(|l| l.user.id);
    let v = article_json(&st, &a, strs(&a.tags), viewer, a.base_json()).await?;
    ok(json!({ "article": v }))
}

/// The ownership check `loggedUser.id !== article.author.id`: an article without author fails on `.id` of null.
fn check_owner(me: &LoggedUser, a: &Article) -> R<()> {
    let Some(author) = &a.author else { return Err(AppError::js(read_err("null", "id"))) };
    if author.id != me.user.id {
        return Err(AppError::Forbidden("article"));
    }
    Ok(())
}

pub async fn update_article(
    State(st): State<AppState>,
    Seg(slug): Seg<3>,
    MaybeUser(u): MaybeUser,
    Extension(JsBody(b)): Extension<JsBody>,
) -> R<Response> {
    let me = me(&u)?;
    let Some(a) = db::article_by_slug(&st.db, &slug, false).await? else {
        return Err(AppError::NotFound("Article", ""));
    };
    check_owner(me, &a)?;
    // the body is read only now, after the lookup and the ownership check
    let body = body_or(&b, "article")?;
    let article = prop(body, "article");
    if let Some(n) = nullish(article) {
        return Err(AppError::js(destructure_err("title", "req.body.article", n)));
    }
    let article = article.unwrap();
    let mut set: Vec<(&str, Value)> = Vec::new();
    if let Some(t) = prop(article, "title").filter(|v| truthy(Some(v))) {
        set.push(("slug", Value::String(slugify(t)?)));
        set.push(("title", t.clone()));
    }
    if let Some(d) = prop(article, "description").filter(|v| truthy(Some(v))) {
        set.push(("description", d.clone()));
    }
    if let Some(x) = prop(article, "body").filter(|v| truthy(Some(v))) {
        set.push(("body", x.clone()));
    }
    let current = |k: &str| -> Value {
        match k {
            "slug" => json!(a.slug),
            "title" => json!(a.title),
            "description" => json!(a.description),
            _ => json!(a.body),
        }
    };
    let changed: Vec<(&str, &Value)> = set.iter().filter(|(k, v)| *v != current(k)).map(|(k, v)| (*k, v)).collect();
    let mut fields = a.base_json();
    if !changed.is_empty() {
        // save() validates and writes only what changed, and stamps updatedAt; with no change it does nothing
        string_violations(&changed)?;
        let t = now();
        let assigns: Vec<String> = changed.iter().enumerate().map(|(i, (k, _))| format!("\"{k}\"=${}", i + 1)).collect();
        let sql = format!(
            r#"UPDATE "Articles" SET {},"updatedAt"=${} WHERE "id" = ${}"#,
            assigns.join(","),
            changed.len() + 1,
            changed.len() + 2
        );
        let mut q = sqlx_core::query::query(&sql);
        for (_, v) in &changed {
            q = q.bind(as_param(v));
        }
        q.bind(t).bind(a.id).execute(&st.db).await?;
        fields.insert("updatedAt".into(), iso(&t));
    }
    for (k, v) in &set {
        fields.insert((*k).into(), v.clone());
    }
    let v = article_json(&st, &a, strs(&a.tags), Some(me.user.id), fields).await?;
    ok(json!({ "article": v }))
}

pub async fn delete_article(State(st): State<AppState>, Seg(slug): Seg<3>, MaybeUser(u): MaybeUser) -> R<Response> {
    let me = me(&u)?;
    let Some(a) = db::article_by_slug(&st.db, &slug, false).await? else {
        return Err(AppError::NotFound("Article", ""));
    };
    check_owner(me, &a)?;
    sqlx_core::query::query(&format!(r#"DELETE FROM "Articles" WHERE "id" = {}"#, a.id)).execute(&st.db).await?;
    ok(json!({ "message": { "body": ["Article deleted successfully"] } }))
}

// ---- favorites.js ----------------------------------------------------------------------------------------------

pub async fn favorite_toggler(
    State(st): State<AppState>,
    method: Method,
    Seg(slug): Seg<3>,
    MaybeUser(u): MaybeUser,
) -> R<Response> {
    let me = me(&u)?;
    let Some(a) = db::article_by_slug(&st.db, &slug, true).await? else {
        return Err(AppError::NotFound("Article", ""));
    };
    let uid = me.user.id;
    if method == Method::POST {
        let exists = sqlx_core::query::query(&format!(
            r#"SELECT "articleId", "userId" FROM "Favorites" AS "Favorites" WHERE "Favorites"."articleId" = {} AND "Favorites"."userId" IN ({uid});"#,
            a.id
        ))
        .fetch_optional(&st.db)
        .await?;
        if exists.is_none() {
            sqlx_core::query::query(&format!(
                r#"INSERT INTO "Favorites" ("articleId","userId") VALUES ({},{uid}) RETURNING "articleId","userId";"#,
                a.id
            ))
            .fetch_one(&st.db)
            .await?;
        }
    } else if method == Method::DELETE {
        sqlx_core::query::query(&format!(r#"DELETE FROM "Favorites" WHERE "articleId" = {} AND "userId" IN ({uid})"#, a.id))
            .execute(&st.db)
            .await?;
    }
    let v = article_json(&st, &a, strs(&a.tags), Some(uid), a.base_json()).await?;
    ok(json!({ "article": v }))
}

// ---- comments.js -----------------------------------------------------------------------------------------------

fn comment_base(r: &sqlx_postgres::PgRow) -> R<Map<String, Value>> {
    let mut m = Map::new();
    m.insert("id".into(), Value::from(r.try_get::<i32, _>("id")?));
    m.insert("body".into(), json!(r.try_get::<Option<String>, _>("body")?));
    m.insert("createdAt".into(), iso(&r.try_get::<db::Ts, _>("createdAt")?));
    m.insert("updatedAt".into(), iso(&r.try_get::<db::Ts, _>("updatedAt")?));
    Ok(m)
}

pub async fn all_comments(State(st): State<AppState>, Seg(slug): Seg<3>, MaybeUser(u): MaybeUser) -> R<Response> {
    let Some(a) = db::article_plain(&st.db, &slug).await? else {
        return Err(AppError::NotFound("Article", ""));
    };
    let viewer = u.as_ref().map(|l| l.user.id);
    let rows = sqlx_core::query::query(&format!(
        r#"SELECT "Comment"."id", "Comment"."body", "Comment"."createdAt", "Comment"."updatedAt", "Comment"."articleId", "Comment"."userId", "author"."id" AS "author.id", "author"."username" AS "author.username", "author"."bio" AS "author.bio", "author"."image" AS "author.image", "author"."password" AS "author.password", "author"."createdAt" AS "author.createdAt", "author"."updatedAt" AS "author.updatedAt" FROM "Comments" AS "Comment" LEFT OUTER JOIN "Users" AS "author" ON "Comment"."userId" = "author"."id" WHERE "Comment"."articleId" = {};"#,
        a.id
    ))
    .fetch_all(&st.db)
    .await?;
    let mut out = Vec::new();
    for r in &rows {
        let author = match r.try_get::<Option<i32>, _>("author.id")? {
            Some(_) => Some(User::from_row(r, "author.")?),
            None => None,
        };
        let user_id: Option<i32> = r.try_get("userId")?;
        let mut m = comment_base(r)?;
        m.insert("author".into(), author_json(&st, author.as_ref(), user_id, viewer).await?);
        out.push(Value::Object(m));
    }
    ok(json!({ "comments": out }))
}

pub async fn create_comment(
    State(st): State<AppState>,
    Seg(slug): Seg<3>,
    MaybeUser(u): MaybeUser,
    Extension(JsBody(b)): Extension<JsBody>,
) -> R<Response> {
    let me = me(&u)?;
    let body = body_or(&b, "comment")?;
    let comment = prop(body, "comment");
    if let Some(n) = nullish(comment) {
        return Err(AppError::js(destructure_err("body", "req.body.comment", n)));
    }
    let text = prop(comment.unwrap(), "body");
    if !truthy(text) {
        return Err(AppError::required("Comment body"));
    }
    let text = text.unwrap();
    let Some(a) = db::article_plain(&st.db, &slug).await? else {
        return Err(AppError::NotFound("Article", ""));
    };
    string_violations(&[("body", text)])?;
    let t = now();
    let row = sqlx_core::query::query(
        r#"INSERT INTO "Comments" ("id","body","createdAt","updatedAt","articleId","userId") VALUES (DEFAULT,$1,$2,$3,$4,$5) RETURNING "id","body","createdAt","updatedAt","articleId","userId";"#,
    )
    .bind(as_param(text))
    .bind(t)
    .bind(t)
    .bind(a.id)
    .bind(me.user.id)
    .fetch_one(&st.db)
    .await?;
    let mut m = comment_base(&row)?;
    m.insert("author".into(), Value::Object(profile_json(&st, &me.user, Some(me.user.id)).await?));
    Ok(json(StatusCode::CREATED, json!({ "comment": m })))
}

pub async fn delete_comment(State(st): State<AppState>, Seg(id): Seg<5>, MaybeUser(u): MaybeUser) -> R<Response> {
    let me = me(&u)?;
    // findByPk(commentId) writes the id as a string literal: Postgres casts it, and refuses what is not an integer
    let row = sqlx_core::query::query(&format!(
        r#"SELECT "id", "body", "createdAt", "updatedAt", "articleId", "userId" FROM "Comments" AS "Comment" WHERE "Comment"."id" = {};"#,
        lit(&id)
    ))
    .fetch_optional(&st.db)
    .await?;
    let Some(row) = row else { return Err(AppError::NotFound("Comment", "")) };
    let owner: Option<i32> = row.try_get("userId")?;
    if owner != Some(me.user.id) {
        return Err(AppError::Forbidden("comment"));
    }
    let cid: i32 = row.try_get("id")?;
    sqlx_core::query::query(&format!(r#"DELETE FROM "Comments" WHERE "id" = {cid}"#)).execute(&st.db).await?;
    ok(json!({ "message": { "body": ["Comment deleted successfully"] } }))
}

// ---- profiles.js -----------------------------------------------------------------------------------------------

async fn profile_by_name(st: &AppState, name: &str) -> R<User> {
    let cond = format!(r#""User"."username" = {}"#, lit(name));
    db::user_where(&st.db, USER_COLS_NO_EMAIL, &cond).await?.ok_or(AppError::NotFound("User profile", ""))
}

pub async fn get_profile(State(st): State<AppState>, Seg(name): Seg<3>, MaybeUser(u): MaybeUser) -> R<Response> {
    let p = profile_by_name(&st, &name).await?;
    let viewer = u.as_ref().map(|l| l.user.id);
    ok(json!({ "profile": profile_json(&st, &p, viewer).await? }))
}

pub async fn follow_toggler(
    State(st): State<AppState>,
    method: Method,
    Seg(name): Seg<3>,
    MaybeUser(u): MaybeUser,
) -> R<Response> {
    let me = me(&u)?;
    let p = profile_by_name(&st, &name).await?;
    let uid = me.user.id;
    if method == Method::POST {
        let exists = sqlx_core::query::query(&format!(
            r#"SELECT "userId", "followerId" FROM "Followers" AS "Followers" WHERE "Followers"."userId" = {} AND "Followers"."followerId" IN ({uid});"#,
            p.id
        ))
        .fetch_optional(&st.db)
        .await?;
        if exists.is_none() {
            sqlx_core::query::query(&format!(
                r#"INSERT INTO "Followers" ("userId","followerId") VALUES ({},{uid}) RETURNING "userId","followerId";"#,
                p.id
            ))
            .fetch_one(&st.db)
            .await?;
        }
    } else if method == Method::DELETE {
        sqlx_core::query::query(&format!(r#"DELETE FROM "Followers" WHERE "userId" = {} AND "followerId" IN ({uid})"#, p.id))
            .execute(&st.db)
            .await?;
    }
    ok(json!({ "profile": profile_json(&st, &p, Some(uid)).await? }))
}

// ---- tags.js ---------------------------------------------------------------------------------------------------

pub async fn tags(State(st): State<AppState>) -> R<Response> {
    let rows = sqlx_core::query::query(r#"SELECT "name" FROM "Tags" AS "Tag";"#).fetch_all(&st.db).await?;
    let names = rows.iter().map(|r| r.try_get::<String, _>("name")).collect::<Result<Vec<_>, _>>()?;
    ok(json!({ "tags": names }))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn verifies_a_hash_made_by_node_bcrypt() {
        // require("bcrypt").hash("password123", 10) on the original's node_modules
        let h = "$2b$10$Z45lcitwycYambcUU5mrkeut2ibDRAEqj2eXJEzZKWnKiDX4FT1Qm";
        assert!(bcrypt_compare(Some(&json!("password123")), Some(h)).unwrap());
        assert!(!bcrypt_compare(Some(&json!("nope")), Some(h)).unwrap());
    }
    #[test]
    fn slugs_of_the_original() {
        assert_eq!(slugify(&json!(" H\u{e9}llo W\u{f6}rld_x ")).unwrap(), "h-llo-w-rld-x");
    }
}
