//! PostgreSQL access and the schema. Django's table and column names (the migrations of accounts, articles, comments
//! and jwt_ninja, plus the fixture's `comments_comment.deleted_at`), created only when missing. NOTE
//! `accounts_user_followers.from_user_id` is the FOLLOWED user and `to_user_id` the follower. Autocommit in UTC, like
//! Django without `ATOMIC_REQUESTS`.

use crate::errors::R;
use chrono::{DateTime, Utc};
use serde_json::Value;
use sqlx_core::row::Row as _;
use sqlx_postgres::{PgPool, PgRow};

pub const SCHEMA: &str = r#"
create table if not exists accounts_user (
  id bigserial primary key,
  password varchar(128) not null,
  last_login timestamptz,
  is_superuser boolean not null,
  is_staff boolean not null,
  is_active boolean not null,
  date_joined timestamptz not null,
  email varchar(254) not null unique,
  username varchar(60) not null unique,
  bio text not null,
  image varchar(200)
);
create table if not exists accounts_user_followers (
  id bigserial primary key,
  from_user_id bigint not null references accounts_user (id),
  to_user_id bigint not null references accounts_user (id),
  unique (from_user_id, to_user_id)
);
create table if not exists articles_tag (
  id bigserial primary key,
  name varchar(100) not null unique
);
create table if not exists articles_article (
  id bigserial primary key,
  title varchar(150) not null,
  summary text not null,
  content text not null,
  created timestamptz not null,
  updated timestamptz not null,
  slug varchar(255) not null unique,
  author_id bigint not null references accounts_user (id)
);
create index if not exists articles_article_author_id on articles_article (author_id);
create table if not exists articles_article_tags (
  id bigserial primary key,
  article_id bigint not null references articles_article (id),
  tag_id bigint not null references articles_tag (id),
  unique (article_id, tag_id)
);
create table if not exists articles_article_favorites (
  id bigserial primary key,
  article_id bigint not null references articles_article (id),
  user_id bigint not null references accounts_user (id),
  unique (article_id, user_id)
);
create table if not exists comments_comment (
  id bigserial primary key,
  content text not null,
  created timestamptz not null,
  updated timestamptz not null,
  article_id bigint not null references articles_article (id),
  author_id bigint not null references accounts_user (id),
  deleted_at timestamptz
);
create index if not exists comments_comment_article_id on comments_comment (article_id);
create index if not exists comments_comment_author_id on comments_comment (author_id);
create table if not exists jwt_ninja_session (
  id varchar(43) primary key,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  expired_at timestamptz,
  ip_address inet,
  data jsonb not null,
  user_id bigint not null references accounts_user (id),
  previous_refresh_jti varchar(43),
  refresh_jti varchar(43),
  rotated_at timestamptz,
  location jsonb,
  user_agent text not null
);
create index if not exists jwt_ninja_session_expired_at on jwt_ninja_session (expired_at);
create index if not exists jwt_ninja_session_user_id on jwt_ninja_session (user_id);
"#;

pub struct Row(pub PgRow);

impl Row {
    pub fn i64(&self, c: &str) -> i64 {
        self.0.try_get::<i64, _>(c).unwrap_or_default()
    }
    pub fn str(&self, c: &str) -> String {
        self.0.try_get::<Option<String>, _>(c).ok().flatten().unwrap_or_default()
    }
    pub fn opt_str(&self, c: &str) -> Option<String> {
        self.0.try_get::<Option<String>, _>(c).ok().flatten()
    }
    pub fn get_bool(&self, c: &str) -> bool {
        self.0.try_get::<bool, _>(c).unwrap_or(false)
    }
    pub fn ts(&self, c: &str) -> Option<DateTime<Utc>> {
        self.0.try_get::<Option<DateTime<Utc>>, _>(c).ok().flatten()
    }
}

fn bind<'q>(
    mut q: sqlx_core::query::Query<'q, sqlx_postgres::Postgres, sqlx_postgres::PgArguments>,
    params: &'q [Value],
) -> sqlx_core::query::Query<'q, sqlx_postgres::Postgres, sqlx_postgres::PgArguments> {
    for p in params {
        q = match p {
            Value::Null => q.bind(None::<String>),
            Value::Bool(b) => q.bind(*b),
            Value::Number(n) => q.bind(n.as_i64().unwrap_or_default()),
            Value::String(s) => q.bind(s.as_str()),
            Value::Array(a) => q.bind(a.iter().filter_map(Value::as_i64).collect::<Vec<i64>>()),
            other => q.bind(other.to_string()),
        };
    }
    q
}

pub async fn one(db: &PgPool, sql: &str, params: &[Value]) -> R<Option<Row>> {
    Ok(bind(sqlx_core::query::query(sql), params).fetch_optional(db).await?.map(Row))
}

pub async fn rows(db: &PgPool, sql: &str, params: &[Value]) -> R<Vec<Row>> {
    Ok(bind(sqlx_core::query::query(sql), params).fetch_all(db).await?.into_iter().map(Row).collect())
}

pub async fn exec(db: &PgPool, sql: &str, params: &[Value]) -> R<u64> {
    Ok(bind(sqlx_core::query::query(sql), params).execute(db).await?.rows_affected())
}

/// The same as `exec`, for a statement whose failure the caller inspects (`IntegrityError`).
pub async fn try_one(db: &PgPool, sql: &str, params: &[Value]) -> Result<Option<Row>, sqlx_core::Error> {
    Ok(bind(sqlx_core::query::query(sql), params).fetch_optional(db).await?.map(Row))
}

/// DjangoJSONEncoder: ISO 8601, microseconds cut to milliseconds, UTC as `Z`.
pub fn iso(t: Option<DateTime<Utc>>) -> Value {
    match t {
        Some(t) => Value::from(t.format("%Y-%m-%dT%H:%M:%S%.3fZ").to_string()),
        None => Value::Null,
    }
}

#[derive(Clone, Debug)]
pub struct User {
    pub id: i64,
    pub email: String,
    pub username: String,
    pub bio: String,
    pub image: Option<String>,
    pub password: String,
    pub is_active: bool,
}

impl From<&Row> for User {
    fn from(r: &Row) -> User {
        User {
            id: r.i64("id"),
            email: r.str("email"),
            username: r.str("username"),
            bio: r.str("bio"),
            image: r.opt_str("image"),
            password: r.str("password"),
            is_active: r.get_bool("is_active"),
        }
    }
}

/// The SQLSTATE class of a failed statement: `23` is psycopg's `IntegrityError`.
pub fn sqlstate(e: &sqlx_core::Error) -> Option<String> {
    match e {
        sqlx_core::Error::Database(d) => d.code().map(|c| c.to_string()),
        _ => None,
    }
}

/// `clean_integrity_error`: the column named in the PostgreSQL `Key (col)=(...)` detail of a unique violation.
pub fn unique_field(e: &sqlx_core::Error) -> Option<String> {
    let sqlx_core::Error::Database(d) = e else { return None };
    if d.code().as_deref() != Some("23505") {
        return None;
    }
    let detail = d.try_downcast_ref::<sqlx_postgres::PgDatabaseError>()?.detail()?.to_string();
    let rest = detail.strip_prefix("Key (")?;
    Some(rest.split(')').next()?.to_string())
}
