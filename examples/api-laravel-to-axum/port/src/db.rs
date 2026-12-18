//! The original's tables (its migrations as `pg_dump --schema-only` prints them, the fixture's `deleted_at` included)
//! and the statements Eloquent sends, read from PostgreSQL's statement log while the original answered the corpus.
//! Lists without `ORDER BY` keep Eloquent's query shape, because PostgreSQL's plan decides the row order.

use serde_json::{json, Value};
use sqlx_core::query::query;
use sqlx_core::row::Row;
use sqlx_postgres::{PgPool, PgRow};

pub const SCHEMA: &str = r#"
create table if not exists users (
    id bigserial constraint users_pkey primary key,
    name character varying(255),
    email character varying(255) not null constraint users_email_unique unique,
    email_verified_at timestamp(0) without time zone,
    password character varying(255) not null,
    remember_token character varying(100),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    username character varying(255) not null constraint users_username_unique unique,
    bio text,
    image text
);
create table if not exists author_follower (
    author_id bigint not null constraint author_follower_author_id_foreign references users(id) on delete cascade,
    follower_id bigint not null constraint author_follower_follower_id_foreign references users(id) on delete cascade,
    constraint author_follower_author_id_follower_id_unique unique (author_id, follower_id)
);
create table if not exists articles (
    id bigserial constraint articles_pkey primary key,
    author_id bigint not null constraint articles_author_id_foreign references users(id) on delete cascade,
    slug character varying(255) not null constraint articles_slug_unique unique,
    title character varying(255) not null,
    description character varying(510) not null,
    body text not null,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);
create table if not exists comments (
    id bigserial constraint comments_pkey primary key,
    article_id bigint not null constraint comments_article_id_foreign references articles(id) on delete cascade,
    author_id bigint not null constraint comments_author_id_foreign references users(id) on delete cascade,
    body text not null,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone
);
create table if not exists tags (
    id bigserial constraint tags_pkey primary key,
    name character varying(255) not null constraint tags_name_unique unique,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);
create table if not exists article_tag (
    article_id bigint not null constraint article_tag_article_id_foreign references articles(id) on delete cascade,
    tag_id bigint not null constraint article_tag_tag_id_foreign references tags(id) on delete cascade,
    constraint article_tag_article_id_tag_id_unique unique (article_id, tag_id)
);
create table if not exists article_favorite (
    article_id bigint not null constraint article_favorite_article_id_foreign references articles(id) on delete cascade,
    user_id bigint not null constraint article_favorite_user_id_foreign references users(id) on delete cascade,
    constraint article_favorite_article_id_user_id_unique unique (article_id, user_id)
);
"#;

pub type DbResult<T> = Result<T, sqlx_core::error::Error>;

/// Eloquent's `Carbon::now()` written by `timestamps()`: `Y-m-d H:i:s` (the fraction is not kept).
pub fn now() -> chrono::NaiveDateTime {
    let n = chrono::Utc::now().naive_utc();
    chrono::NaiveDateTime::parse_from_str(&n.format("%Y-%m-%d %H:%M:%S").to_string(), "%Y-%m-%d %H:%M:%S").unwrap_or(n)
}

/// A Carbon date in a resource: ISO 8601 UTC with six fraction digits.
pub fn iso(d: Option<chrono::NaiveDateTime>) -> Value {
    match d {
        Some(d) => Value::String(d.format("%Y-%m-%dT%H:%M:%S.000000Z").to_string()),
        None => Value::Null,
    }
}

#[derive(Clone, Debug)]
pub struct User {
    pub id: i64,
    pub email: String,
    pub password: String,
    pub username: String,
    pub bio: Option<String>,
    pub image: Option<String>,
}

fn user_of(r: &PgRow) -> DbResult<User> {
    Ok(User {
        id: r.try_get("id")?,
        email: r.try_get("email")?,
        password: r.try_get("password")?,
        username: r.try_get("username")?,
        bio: r.try_get("bio")?,
        image: r.try_get("image")?,
    })
}

pub async fn user_by_id(db: &PgPool, id: i64) -> DbResult<Option<User>> {
    match query(r#"select * from "users" where "id" = $1 limit 1"#).bind(id).fetch_optional(db).await? {
        Some(r) => Ok(Some(user_of(&r)?)),
        None => Ok(None),
    }
}

/// `User::where<Column>($value)->first()`; `column` is a fixed name.
pub async fn user_by(db: &PgPool, column: &str, value: &str) -> DbResult<Option<User>> {
    let sql = format!(r#"select * from "users" where "{column}" = $1 limit 1"#);
    match query(&sql).bind(value).fetch_optional(db).await? {
        Some(r) => Ok(Some(user_of(&r)?)),
        None => Ok(None),
    }
}

/// `UserResource`: the token is a new one on every answer.
pub fn user_json(u: &User) -> Value {
    json!({ "user": { "username": u.username, "bio": u.bio, "image": u.image, "email": u.email, "token": crate::jwt::issue(u.id) } })
}

/// `$viewer->following($author)`.
pub async fn following(db: &PgPool, viewer: i64, author: i64) -> DbResult<bool> {
    query(r#"select exists(select * from "users" inner join "author_follower" on "users"."id" = "author_follower"."follower_id" where "author_follower"."author_id" = $1 and "users"."id" = $2) as "exists""#)
        .bind(viewer)
        .bind(author)
        .fetch_one(db)
        .await?
        .try_get(0)
}

/// `ProfileResource`: `following` only for a signed-in viewer (`$this->when($user !== null, ...)`).
pub async fn profile_json(db: &PgPool, u: &User, viewer: Option<&User>) -> DbResult<Value> {
    let mut p = json!({ "username": u.username, "bio": u.bio, "image": u.image });
    if let Some(v) = viewer {
        p["following"] = Value::Bool(following(db, v.id, u.id).await?);
    }
    Ok(p)
}

#[derive(Clone, Debug)]
pub struct Article {
    pub id: i64,
    pub author_id: i64,
    pub slug: String,
    pub title: String,
    pub description: String,
    pub body: String,
    pub created_at: Option<chrono::NaiveDateTime>,
    pub updated_at: Option<chrono::NaiveDateTime>,
}

pub fn article_of(r: &PgRow) -> DbResult<Article> {
    Ok(Article {
        id: r.try_get("id")?,
        author_id: r.try_get("author_id")?,
        slug: r.try_get("slug")?,
        title: r.try_get("title")?,
        description: r.try_get("description")?,
        body: r.try_get("body")?,
        created_at: r.try_get("created_at")?,
        updated_at: r.try_get("updated_at")?,
    })
}

pub async fn article_by_slug(db: &PgPool, slug: &str) -> DbResult<Option<Article>> {
    match query(r#"select * from "articles" where "slug" = $1 limit 1"#).bind(slug).fetch_optional(db).await? {
        Some(r) => Ok(Some(article_of(&r)?)),
        None => Ok(None),
    }
}

pub async fn article_by_id(db: &PgPool, id: i64) -> DbResult<Option<Article>> {
    match query(r#"select * from "articles" where "articles"."id" = $1 limit 1"#).bind(id).fetch_optional(db).await? {
        Some(r) => Ok(Some(article_of(&r)?)),
        None => Ok(None),
    }
}

/// `ArticleResource`, without the wrapper.
pub async fn article_json(db: &PgPool, a: &Article, viewer: Option<&User>) -> DbResult<Value> {
    let tags: Vec<String> = query(r#"select "tags".*, "article_tag"."article_id" as "pivot_article_id", "article_tag"."tag_id" as "pivot_tag_id" from "tags" inner join "article_tag" on "tags"."id" = "article_tag"."tag_id" where "article_tag"."article_id" = $1"#)
        .bind(a.id)
        .fetch_all(db)
        .await?
        .iter()
        .map(|r| r.try_get("name"))
        .collect::<DbResult<_>>()?;
    let mut out = json!({
        "slug": a.slug, "title": a.title, "description": a.description, "body": a.body, "tagList": tags,
        "createdAt": iso(a.created_at), "updatedAt": iso(a.updated_at),
    });
    if let Some(v) = viewer {
        let fav: bool = query(r#"select exists(select * from "users" inner join "article_favorite" on "users"."id" = "article_favorite"."user_id" where "article_favorite"."article_id" = $1 and "users"."id" = $2) as "exists""#)
            .bind(a.id)
            .bind(v.id)
            .fetch_one(db)
            .await?
            .try_get(0)?;
        out["favorited"] = Value::Bool(fav);
    }
    let count = query(r#"select "users".*, "article_favorite"."article_id" as "pivot_article_id", "article_favorite"."user_id" as "pivot_user_id" from "users" inner join "article_favorite" on "users"."id" = "article_favorite"."user_id" where "article_favorite"."article_id" = $1"#)
        .bind(a.id)
        .fetch_all(db)
        .await?
        .len();
    out["favoritesCount"] = json!(count);
    let author = match user_by_id(db, a.author_id).await? {
        Some(u) => profile_json(db, &u, viewer).await?,
        None => Value::Null,
    };
    out["author"] = author;
    Ok(out)
}

#[derive(Clone, Debug)]
pub struct Comment {
    pub id: i64,
    pub author_id: i64,
    pub body: String,
    pub created_at: Option<chrono::NaiveDateTime>,
    pub updated_at: Option<chrono::NaiveDateTime>,
}

pub fn comment_of(r: &PgRow) -> DbResult<Comment> {
    Ok(Comment {
        id: r.try_get("id")?,
        author_id: r.try_get("author_id")?,
        body: r.try_get("body")?,
        created_at: r.try_get("created_at")?,
        updated_at: r.try_get("updated_at")?,
    })
}

/// `CommentResource`, without the wrapper.
pub async fn comment_json(db: &PgPool, c: &Comment, viewer: Option<&User>) -> DbResult<Value> {
    let author = match user_by_id(db, c.author_id).await? {
        Some(u) => profile_json(db, &u, viewer).await?,
        None => Value::Null,
    };
    Ok(json!({ "id": c.id, "createdAt": iso(c.created_at), "updatedAt": iso(c.updated_at), "body": c.body, "author": author }))
}
