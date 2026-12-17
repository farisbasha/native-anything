//! The data layer. The original used Sequelize; the port keeps its tables (the DDL below is `pg_dump --schema-only`
//! of the original's database after `sequelize.sync()`) and, where an answer depends on the row order Postgres
//! returns, the SQL Sequelize sent (copied from its query log). WHERE values are written into the SQL the way
//! Sequelize writes them, so a value of the wrong type fails in Postgres with the same message.

use crate::errors::{AppError, R};
use crate::js::{inspect, num_str};
use chrono::{DateTime, SubsecRound, Utc};
use serde_json::{json, Map, Value};
use sqlx_postgres::{PgPool, PgRow};
use sqlx_core::row::Row;

pub type Ts = DateTime<Utc>;

/// Sequelize stamps rows with a JS Date: millisecond precision.
pub fn now() -> Ts {
    Utc::now().trunc_subsecs(3)
}

pub fn iso(t: &Ts) -> Value {
    Value::from(t.format("%Y-%m-%dT%H:%M:%S%.3fZ").to_string())
}

pub const SCHEMA: &str = r#"
CREATE TABLE IF NOT EXISTS "Tags" (name character varying(255) NOT NULL PRIMARY KEY);
CREATE TABLE IF NOT EXISTS "Users" (
    id serial PRIMARY KEY,
    email character varying(255),
    username character varying(255),
    bio text,
    image text,
    password character varying(255),
    "createdAt" timestamp with time zone NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL
);
CREATE TABLE IF NOT EXISTS "Articles" (
    id serial PRIMARY KEY,
    slug character varying(255),
    title character varying(255),
    description text,
    body text,
    "createdAt" timestamp with time zone NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL,
    "userId" integer REFERENCES "Users"(id) ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS "Comments" (
    id serial PRIMARY KEY,
    body text,
    "createdAt" timestamp with time zone NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL,
    "articleId" integer REFERENCES "Articles"(id) ON UPDATE CASCADE ON DELETE CASCADE,
    "userId" integer REFERENCES "Users"(id) ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS "Favorites" (
    "articleId" integer NOT NULL REFERENCES "Articles"(id) ON UPDATE CASCADE ON DELETE CASCADE,
    "userId" integer NOT NULL REFERENCES "Users"(id) ON UPDATE CASCADE ON DELETE CASCADE,
    PRIMARY KEY ("articleId", "userId")
);
CREATE TABLE IF NOT EXISTS "Followers" (
    "userId" integer NOT NULL REFERENCES "Users"(id) ON UPDATE CASCADE ON DELETE CASCADE,
    "followerId" integer NOT NULL REFERENCES "Users"(id) ON UPDATE CASCADE ON DELETE CASCADE,
    PRIMARY KEY ("userId", "followerId")
);
CREATE TABLE IF NOT EXISTS "TagList" (
    "articleId" integer NOT NULL REFERENCES "Articles"(id) ON UPDATE CASCADE ON DELETE CASCADE,
    "tagName" character varying(255) NOT NULL REFERENCES "Tags"(name) ON UPDATE CASCADE ON DELETE CASCADE,
    PRIMARY KEY ("articleId", "tagName")
);
"#;

/// A string literal the way Sequelize escapes it for Postgres ('' for ', a NUL becomes the two characters \0).
pub fn lit(s: &str) -> String {
    format!("'{}'", s.replace('\'', "''").replace('\0', "\\0"))
}

/// One value inside a literal list.
fn lit_value(v: &Value) -> String {
    match v {
        Value::Null => "NULL".into(),
        Value::Bool(b) => b.to_string(),
        Value::Number(n) => num_str(n.as_f64().unwrap_or(f64::NAN)),
        Value::String(s) => lit(s),
        other => lit(&other.to_string()),
    }
}

/// `where: { <field>: v }` on column `col`, as Sequelize renders it.
pub fn where_eq(col: &str, field: &str, v: Option<&Value>) -> R<String> {
    Ok(match v {
        None => return Err(AppError::js(format!("WHERE parameter \"{field}\" has invalid \"undefined\" value"))),
        Some(Value::Null) => format!("{col} IS NULL"),
        Some(Value::Array(a)) if a.is_empty() => format!("{col} IN (NULL)"),
        Some(Value::Array(a)) => format!("{col} IN ({})", a.iter().map(lit_value).collect::<Vec<_>>().join(", ")),
        Some(o @ Value::Object(_)) => return Err(AppError::js(format!("Invalid value {}", inspect(o)))),
        Some(x) => format!("{col} = {}", lit_value(x)),
    })
}

/// A user row (the attributes a query selected; `email` is excluded where the original excluded it).
#[derive(Clone, Debug)]
pub struct User {
    pub id: i32,
    pub email: Option<Option<String>>,
    pub username: Option<String>,
    pub bio: Option<String>,
    pub image: Option<String>,
    pub password: Option<String>,
}

impl User {
    pub fn from_row(r: &PgRow, prefix: &str) -> R<User> {
        let c = |n: &str| format!("{prefix}{n}");
        Ok(User {
            id: r.try_get(c("id").as_str())?,
            email: r.try_get::<Option<String>, _>(c("email").as_str()).ok(),
            username: r.try_get(c("username").as_str())?,
            bio: r.try_get(c("bio").as_str())?,
            image: r.try_get(c("image").as_str())?,
            password: r.try_get(c("password").as_str()).ok().flatten(),
        })
    }
    /// User.toJSON() without id, password and timestamps: the public profile fields.
    pub fn public(&self) -> Map<String, Value> {
        let mut m = Map::new();
        m.insert("username".into(), json!(self.username));
        m.insert("bio".into(), json!(self.bio));
        m.insert("image".into(), json!(self.image));
        m
    }
}

pub const USER_COLS: &str = r#""id", "email", "username", "bio", "image", "password", "createdAt", "updatedAt""#;
pub const USER_COLS_NO_EMAIL: &str = r#""id", "username", "bio", "image", "password", "createdAt", "updatedAt""#;

pub async fn user_where(db: &PgPool, cols: &str, cond: &str) -> R<Option<User>> {
    let sql = format!(r#"SELECT {cols} FROM "Users" AS "User" WHERE {cond} LIMIT 1;"#);
    match sqlx_core::query::query(&sql).fetch_optional(db).await? {
        Some(r) => Ok(Some(User::from_row(&r, "")?)),
        None => Ok(None),
    }
}

/// `user.hasFollower(other)` (Followers.userId = followed, Followers.followerId = follower).
pub async fn has_follower(db: &PgPool, user_id: i32, follower: Option<i32>) -> R<bool> {
    let Some(f) = follower else { return Ok(false) };
    let sql = format!(
        r#"SELECT "User"."id" FROM "Users" AS "User" INNER JOIN "Followers" AS "Followers" ON "User"."id" = "Followers"."followerId" AND "Followers"."userId" = {user_id} WHERE ((("User"."id" = {f})));"#
    );
    Ok(sqlx_core::query::query(&sql).fetch_optional(db).await?.is_some())
}

pub async fn count_followers(db: &PgPool, user_id: i32) -> R<i64> {
    let sql = format!(
        r#"SELECT COUNT("User"."id") AS "count" FROM "Users" AS "User" INNER JOIN "Followers" AS "Followers" ON "User"."id" = "Followers"."followerId" AND "Followers"."userId" = {user_id};"#
    );
    Ok(sqlx_core::query::query(&sql).fetch_one(db).await?.try_get::<i64, _>("count")?)
}

/// `article.hasUser(user)`: favorited by that user.
pub async fn has_favorite(db: &PgPool, article_id: i32, user: Option<i32>) -> R<bool> {
    let Some(u) = user else { return Ok(false) };
    let sql = format!(
        r#"SELECT "User"."id" FROM "Users" AS "User" INNER JOIN "Favorites" AS "Favorites" ON "User"."id" = "Favorites"."userId" AND "Favorites"."articleId" = {article_id} WHERE ((("User"."id" = {u})));"#
    );
    Ok(sqlx_core::query::query(&sql).fetch_optional(db).await?.is_some())
}

pub async fn count_favorites(db: &PgPool, article_id: i32) -> R<i64> {
    let sql = format!(
        r#"SELECT COUNT("User"."id") AS "count" FROM "Users" AS "User" INNER JOIN "Favorites" AS "Favorites" ON "User"."id" = "Favorites"."userId" AND "Favorites"."articleId" = {article_id};"#
    );
    Ok(sqlx_core::query::query(&sql).fetch_one(db).await?.try_get::<i64, _>("count")?)
}

/// `article.getTagList()`: no ORDER BY, so the order is the one Postgres returns for this exact query.
pub async fn tag_list(db: &PgPool, article_id: i32) -> R<Vec<String>> {
    let sql = format!(
        r#"SELECT "Tag"."name", "TagList"."articleId" AS "TagList.articleId", "TagList"."tagName" AS "TagList.tagName" FROM "Tags" AS "Tag" INNER JOIN "TagList" AS "TagList" ON "Tag"."name" = "TagList"."tagName" AND "TagList"."articleId" = {article_id};"#
    );
    let rows = sqlx_core::query::query(&sql).fetch_all(db).await?;
    rows.iter().map(|r| Ok(r.try_get::<String, _>("name")?)).collect()
}

/// An article row with what the original's include brought along.
#[derive(Clone, Debug)]
pub struct Article {
    pub id: i32,
    pub slug: Option<String>,
    pub title: Option<String>,
    pub description: Option<String>,
    pub body: Option<String>,
    pub created_at: Ts,
    pub updated_at: Ts,
    pub user_id: Option<i32>,
    /// `tagList` of the include, in row order
    pub tags: Vec<String>,
    /// `author` of the include (None: the article has no author row)
    pub author: Option<User>,
}

impl Article {
    fn from_row(r: &PgRow) -> R<Article> {
        Ok(Article {
            id: r.try_get("id")?,
            slug: r.try_get("slug")?,
            title: r.try_get("title")?,
            description: r.try_get("description")?,
            body: r.try_get("body")?,
            created_at: r.try_get("createdAt")?,
            updated_at: r.try_get("updatedAt")?,
            user_id: r.try_get("userId")?,
            tags: Vec::new(),
            author: None,
        })
    }

    /// Article.toJSON() without id and userId: the plain fields, before the handler appends more.
    pub fn base_json(&self) -> Map<String, Value> {
        let mut m = Map::new();
        m.insert("slug".into(), json!(self.slug));
        m.insert("title".into(), json!(self.title));
        m.insert("description".into(), json!(self.description));
        m.insert("body".into(), json!(self.body));
        m.insert("createdAt".into(), iso(&self.created_at));
        m.insert("updatedAt".into(), iso(&self.updated_at));
        m
    }
}

/// Rows of an Article query with `tagList` and `author` includes, folded the way Sequelize builds instances:
/// one article per id in first-seen order, its tags in row order.
pub fn fold_articles(rows: &[PgRow]) -> R<Vec<Article>> {
    let mut out: Vec<Article> = Vec::new();
    for r in rows {
        let id: i32 = r.try_get("id")?;
        let i = match out.iter().position(|a| a.id == id) {
            Some(i) => i,
            None => {
                let mut a = Article::from_row(r)?;
                if r.try_get::<Option<i32>, _>("author.id")?.is_some() {
                    a.author = Some(User::from_row(r, "author.")?);
                }
                out.push(a);
                out.len() - 1
            }
        };
        if let Ok(Some(t)) = r.try_get::<Option<String>, _>("tagList.name") {
            out[i].tags.push(t);
        }
    }
    Ok(out)
}

const TAG_JOIN: &str = r#"LEFT OUTER JOIN ( "TagList" AS "tagList->TagList" INNER JOIN "Tags" AS "tagList" ON "tagList"."name" = "tagList->TagList"."tagName") ON "Article"."id" = "tagList->TagList"."articleId""#;
const AUTHOR_FULL: &str = r#""author"."id" AS "author.id", "author"."username" AS "author.username", "author"."bio" AS "author.bio", "author"."image" AS "author.image", "author"."password" AS "author.password", "author"."createdAt" AS "author.createdAt", "author"."updatedAt" AS "author.updatedAt""#;
const AUTHOR_SHORT: &str = r#""author"."id" AS "author.id", "author"."username" AS "author.username", "author"."bio" AS "author.bio", "author"."image" AS "author.image""#;
const TAG_COLS: &str = r#""tagList"."name" AS "tagList.name", "tagList->TagList"."articleId" AS "tagList.TagList.articleId", "tagList->TagList"."tagName" AS "tagList.TagList.tagName""#;
const ARTICLE_COLS: &str = r#""Article"."id", "Article"."slug", "Article"."title", "Article"."description", "Article"."body", "Article"."createdAt", "Article"."updatedAt", "Article"."userId""#;

/// `Article.findOne({ where: { slug }, include: [tagList, author] })`. `short_author` is the favorite route's
/// include (username, bio, image only).
pub async fn article_by_slug(db: &PgPool, slug: &str, short_author: bool) -> R<Option<Article>> {
    let author = if short_author { AUTHOR_SHORT } else { AUTHOR_FULL };
    let sql = format!(
        r#"SELECT "Article".*, {TAG_COLS}, {author} FROM (SELECT {ARTICLE_COLS} FROM "Articles" AS "Article" WHERE "Article"."slug" = {} LIMIT 1) AS "Article" {TAG_JOIN} LEFT OUTER JOIN "Users" AS "author" ON "Article"."userId" = "author"."id";"#,
        lit(slug)
    );
    let rows = sqlx_core::query::query(&sql).fetch_all(db).await?;
    let mut v = fold_articles(&rows)?;
    if short_author {
        // the short include has no password column: from_row left it None, which is what we want
    }
    Ok(v.pop())
}

/// `Article.findOne({ where: { slug } })` without includes.
pub async fn article_plain(db: &PgPool, slug: &str) -> R<Option<Article>> {
    let sql = format!(
        r#"SELECT "id", "slug", "title", "description", "body", "createdAt", "updatedAt", "userId" FROM "Articles" AS "Article" WHERE "Article"."slug" = {} LIMIT 1;"#,
        lit(slug)
    );
    match sqlx_core::query::query(&sql).fetch_optional(db).await? {
        Some(r) => Ok(Some(Article::from_row(&r)?)),
        None => Ok(None),
    }
}

/// Filters of the article list.
pub struct ListQuery {
    /// `"Article"."userId" IN (...)` (the feed)
    pub feed: Option<Vec<i32>>,
    /// getFavorites of this user id
    pub favorites_of: Option<i32>,
    pub tag: Option<String>,
    pub author: Option<String>,
    pub limit: f64,
    pub offset: f64,
}

/// The findAll of the list, in the two shapes Sequelize uses: with a truthy limit it limits articles in a
/// subquery; with 0 or NaN it puts LIMIT on the joined rows.
pub async fn list_articles(db: &PgPool, q: &ListQuery) -> R<Vec<Article>> {
    let lim = format!("LIMIT {} OFFSET {}", num_str(q.limit), num_str(q.offset));
    let fav_join = q.favorites_of.map(|u| {
        format!(r#" INNER JOIN "Favorites" AS "Favorites" ON "Article"."id" = "Favorites"."articleId" AND "Favorites"."userId" = {u}"#)
    });
    let fav_cols = if q.favorites_of.is_some() {
        r#", "Favorites"."articleId" AS "Favorites.articleId", "Favorites"."userId" AS "Favorites.userId""#
    } else {
        ""
    };
    let feed_where = q.feed.as_ref().map(|ids| {
        let list = if ids.is_empty() { "NULL".to_string() } else { ids.iter().map(|i| i.to_string()).collect::<Vec<_>>().join(", ") };
        format!(r#""Article"."userId" IN ({list})"#)
    });
    let tag_join = match &q.tag {
        Some(t) => format!(
            r#"INNER JOIN ( "TagList" AS "tagList->TagList" INNER JOIN "Tags" AS "tagList" ON "tagList"."name" = "tagList->TagList"."tagName") ON "Article"."id" = "tagList->TagList"."articleId" AND "tagList"."name" = {}"#,
            lit(t)
        ),
        None => TAG_JOIN.to_string(),
    };
    let author_on = match &q.author {
        Some(a) => format!(r#"INNER JOIN "Users" AS "author" ON "Article"."userId" = "author"."id" AND "author"."username" = {}"#, lit(a)),
        None => r#"LEFT OUTER JOIN "Users" AS "author" ON "Article"."userId" = "author"."id""#.to_string(),
    };
    let sql = if q.limit != 0.0 && !q.limit.is_nan() {
        let mut wh: Vec<String> = Vec::new();
        if let Some(f) = &feed_where {
            wh.push(f.clone());
        }
        if let Some(t) = &q.tag {
            wh.push(format!(
                r#"( SELECT "TagList"."articleId" FROM "TagList" AS "TagList" INNER JOIN "Tags" AS "Tag" ON "TagList"."tagName" = "Tag"."name" AND "Tag"."name" = {} WHERE ("Article"."id" = "TagList"."articleId") LIMIT 1 ) IS NOT NULL"#,
                lit(t)
            ));
        }
        let wh = if wh.is_empty() { String::new() } else { format!(" WHERE {}", wh.join(" AND ")) };
        let fav = fav_join.clone().unwrap_or_default();
        if q.author.is_some() {
            format!(
                r#"SELECT "Article".*, {TAG_COLS} FROM (SELECT {ARTICLE_COLS}{fav_cols}, {AUTHOR_FULL} FROM "Articles" AS "Article"{fav} {author_on}{wh} ORDER BY "Article"."createdAt" DESC {lim}) AS "Article" {tag_join} ORDER BY "Article"."createdAt" DESC;"#
            )
        } else {
            format!(
                r#"SELECT "Article".*, {TAG_COLS}, {AUTHOR_FULL} FROM (SELECT {ARTICLE_COLS}{fav_cols} FROM "Articles" AS "Article"{fav}{wh} ORDER BY "Article"."createdAt" DESC {lim}) AS "Article" {tag_join} {author_on} ORDER BY "Article"."createdAt" DESC;"#
            )
        }
    } else {
        let wh = feed_where.map(|f| format!(" WHERE {f}")).unwrap_or_default();
        let fav = fav_join.unwrap_or_default();
        format!(
            r#"SELECT {ARTICLE_COLS}{fav_cols}, {TAG_COLS}, {AUTHOR_FULL} FROM "Articles" AS "Article"{fav} {tag_join} {author_on}{wh} ORDER BY "Article"."createdAt" DESC {lim};"#
        )
    };
    let rows = sqlx_core::query::query(&sql).fetch_all(db).await?;
    fold_articles(&rows)
}

/// The count of findAndCountAll: count("Article"."id") over the same joins, so an article counts once per tag row.
pub async fn count_articles(db: &PgPool, q: &ListQuery) -> R<i64> {
    let tag_join = match &q.tag {
        Some(t) => format!(
            r#"INNER JOIN ( "TagList" AS "tagList->TagList" INNER JOIN "Tags" AS "tagList" ON "tagList"."name" = "tagList->TagList"."tagName") ON "Article"."id" = "tagList->TagList"."articleId" AND "tagList"."name" = {}"#,
            lit(t)
        ),
        None => TAG_JOIN.to_string(),
    };
    let author_on = match &q.author {
        Some(a) => format!(r#"INNER JOIN "Users" AS "author" ON "Article"."userId" = "author"."id" AND "author"."username" = {}"#, lit(a)),
        None => r#"LEFT OUTER JOIN "Users" AS "author" ON "Article"."userId" = "author"."id""#.to_string(),
    };
    let wh = q.feed.as_ref().map(|ids| {
        let list = if ids.is_empty() { "NULL".to_string() } else { ids.iter().map(|i| i.to_string()).collect::<Vec<_>>().join(", ") };
        format!(r#" WHERE "Article"."userId" IN ({list})"#)
    });
    let sql = format!(
        r#"SELECT count("Article"."id") AS "count" FROM "Articles" AS "Article" {tag_join} {author_on}{};"#,
        wh.unwrap_or_default()
    );
    Ok(sqlx_core::query::query(&sql).fetch_one(db).await?.try_get::<i64, _>("count")?)
}

/// `user.countFavorites()`.
pub async fn count_user_favorites(db: &PgPool, user_id: i32) -> R<i64> {
    let sql = format!(
        r#"SELECT COUNT("Article"."id") AS "count" FROM "Articles" AS "Article" INNER JOIN "Favorites" AS "Favorites" ON "Article"."id" = "Favorites"."articleId" AND "Favorites"."userId" = {user_id};"#
    );
    Ok(sqlx_core::query::query(&sql).fetch_one(db).await?.try_get::<i64, _>("count")?)
}

/// Sequelize's type check for STRING and TEXT attributes on save: an array or an object is refused.
pub fn string_violations(fields: &[(&str, &Value)]) -> R<()> {
    let errs: Vec<String> = fields
        .iter()
        .filter(|(_, v)| matches!(v, Value::Array(_) | Value::Object(_)))
        .map(|(k, _)| format!("string violation: {k} cannot be an array or an object"))
        .collect();
    if errs.is_empty() { Ok(()) } else { Err(AppError::js(errs.join(",\n"))) }
}

/// A JSON value bound as a text parameter, as the pg driver sends it (numbers and booleans become their text).
pub fn as_param(v: &Value) -> Option<String> {
    match v {
        Value::Null => None,
        Value::String(s) => Some(s.clone()),
        Value::Number(n) => Some(num_str(n.as_f64().unwrap_or(f64::NAN))),
        Value::Bool(b) => Some(b.to_string()),
        other => Some(other.to_string()),
    }
}
