//! The data layer: the original's Flyway migration `V1__create_tables.sql` verbatim, and the SQL of its MyBatis
//! mappers (`*Mapper.xml`, `*ReadService.xml`) with the same joins and the same missing `order by`, because the row
//! order is visible in the answers. Every value is bound; MyBatis binds with `#{}` too.

use crate::java::iso;
use crate::spring::R;
use serde_json::{json, Value};
use sqlx_sqlite::SqliteRow;
use sqlx_core::row::Row;
use sqlx_sqlite::SqlitePool;

pub const MIGRATION: &str = r#"
create table if not exists users (
  id varchar(255) primary key,
  username varchar(255) UNIQUE,
  password varchar(255),
  email varchar(255) UNIQUE,
  bio text,
  image varchar(511)
);
create table if not exists articles (
  id varchar(255) primary key,
  user_id varchar(255),
  slug varchar(255) UNIQUE,
  title varchar(255),
  description text,
  body text,
  created_at TIMESTAMP NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
create table if not exists article_favorites (
  article_id varchar(255) not null,
  user_id varchar(255) not null,
  primary key(article_id, user_id)
);
create table if not exists follows (
  user_id varchar(255) not null,
  follow_id varchar(255) not null
);
create table if not exists tags (
  id varchar(255) primary key,
  name varchar(255) not null
);
create table if not exists article_tags (
  article_id varchar(255) not null,
  tag_id varchar(255) not null
);
create table if not exists comments (
  id varchar(255) primary key,
  body text,
  article_id varchar(255),
  user_id varchar(255),
  created_at TIMESTAMP NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
"#;

#[derive(Clone, Debug)]
pub struct User {
    pub id: String,
    pub email: Option<String>,
    pub username: Option<String>,
    pub password: Option<String>,
    pub bio: Option<String>,
    pub image: Option<String>,
}

fn user_of(r: &SqliteRow) -> R<User> {
    Ok(User {
        id: r.try_get("id")?,
        email: r.try_get("email")?,
        username: r.try_get("username")?,
        password: r.try_get("password")?,
        bio: r.try_get("bio")?,
        image: r.try_get("image")?,
    })
}

/// `UserRepository.findById / findByUsername / findByEmail`. `column` is one of three fixed names.
pub async fn find_user(db: &SqlitePool, column: &str, value: Option<&str>) -> R<Option<User>> {
    let Some(v) = value else { return Ok(None) };
    let sql = format!("select id, username, email, password, bio, image from users where {column} = ?");
    match sqlx_core::query::query(&sql).bind(v).fetch_optional(db).await? {
        Some(r) => Ok(Some(user_of(&r)?)),
        None => Ok(None),
    }
}

/// `(?,?,...)` for a MyBatis `<foreach open="(" close=")">`. An empty list renders nothing, which is a syntax error in
/// the original; callers only build it for non-empty lists, as the original's control flow does.
pub fn in_list(n: usize) -> String {
    if n == 0 { String::new() } else { format!("({})", vec!["?"; n].join(",")) }
}

#[derive(Clone, Debug)]
pub struct Profile {
    pub id: Option<String>,
    pub username: Option<String>,
    pub bio: Option<String>,
    pub image: Option<String>,
    pub following: bool,
}

impl Profile {
    pub fn json(&self) -> Value {
        json!({ "username": self.username, "bio": self.bio, "image": self.image, "following": self.following })
    }
}

#[derive(Clone, Debug)]
pub struct ArticleData {
    pub id: String,
    pub slug: Option<String>,
    pub title: Option<String>,
    pub description: Option<String>,
    pub body: Option<String>,
    pub favorited: bool,
    pub favorites_count: i64,
    pub created_at: i64,
    pub updated_at: i64,
    pub tags: Vec<String>,
    pub profile: Profile,
}

impl ArticleData {
    /// Jackson writes every getter of ArticleData, `id` and `getCursor()` included.
    pub fn json(&self) -> Value {
        json!({
            "id": self.id, "slug": self.slug, "title": self.title, "description": self.description, "body": self.body,
            "favorited": self.favorited, "favoritesCount": self.favorites_count,
            "createdAt": iso(self.created_at), "updatedAt": iso(self.updated_at),
            "tagList": self.tags, "author": self.profile.json(), "cursor": { "data": iso(self.updated_at) },
        })
    }
}

pub const SELECT_ARTICLE_DATA: &str = "select
  A.id articleId, A.slug articleSlug, A.title articleTitle, A.description articleDescription, A.body articleBody,
  A.created_at articleCreatedAt, A.updated_at articleUpdatedAt, T.name tagName,
  U.id userId, U.username userUsername, U.bio userBio, U.image userImage
  from articles A
  left join article_tags AT on A.id = AT.article_id
  left join tags T on T.id = AT.tag_id
  left join users U on U.id = A.user_id";

fn profile_of(r: &SqliteRow) -> R<Profile> {
    Ok(Profile {
        id: r.try_get("userId")?,
        username: r.try_get("userUsername")?,
        bio: r.try_get("userBio")?,
        image: r.try_get("userImage")?,
        following: false,
    })
}

/// A timestamp column as the original wrote it: epoch milliseconds.
fn millis(r: &SqliteRow, col: &str) -> R<i64> {
    Ok(r.try_get::<i64, _>(col)?)
}

/// MyBatis nested result mapping: rows with the same article id merge, tags collect in row order, without repeats.
pub fn group_articles(rows: &[SqliteRow]) -> R<Vec<ArticleData>> {
    let mut out: Vec<ArticleData> = Vec::new();
    for r in rows {
        let id: String = r.try_get("articleId")?;
        let i = match out.iter().position(|a| a.id == id) {
            Some(i) => i,
            None => {
                out.push(ArticleData {
                    id,
                    slug: r.try_get("articleSlug")?,
                    title: r.try_get("articleTitle")?,
                    description: r.try_get("articleDescription")?,
                    body: r.try_get("articleBody")?,
                    favorited: false,
                    favorites_count: 0,
                    created_at: millis(r, "articleCreatedAt")?,
                    updated_at: millis(r, "articleUpdatedAt")?,
                    tags: Vec::new(),
                    profile: profile_of(r)?,
                });
                out.len() - 1
            }
        };
        if let Some(t) = r.try_get::<Option<String>, _>("tagName")? {
            if !out[i].tags.contains(&t) {
                out[i].tags.push(t);
            }
        }
    }
    Ok(out)
}

pub struct CommentData {
    pub id: String,
    pub body: Option<String>,
    pub created_at: i64,
    pub profile: Profile,
}

impl CommentData {
    pub fn json(&self) -> Value {
        json!({
            "id": self.id, "body": self.body, "createdAt": iso(self.created_at), "updatedAt": iso(self.created_at),
            "author": self.profile.json(), "cursor": { "data": iso(self.created_at) },
        })
    }
}

pub const SELECT_COMMENT: &str = "SELECT C.id commentId, C.body commentBody, C.created_at commentCreatedAt,
    C.article_id commentArticleId, U.id userId, U.username userUsername, U.bio userBio, U.image userImage
    from comments C left join users U on C.user_id = U.id";

pub fn comment_of(r: &SqliteRow) -> R<CommentData> {
    Ok(CommentData {
        id: r.try_get("commentId")?,
        body: r.try_get("commentBody")?,
        created_at: millis(r, "commentCreatedAt")?,
        profile: profile_of(r)?,
    })
}
