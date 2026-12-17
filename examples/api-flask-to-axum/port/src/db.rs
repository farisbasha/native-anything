//! The original's tables, created by `db.create_all()` (SQLAlchemy 1.3 on SQLite; the DDL is what it emits, read with
//! `.schema` from a database it created), and the statements its ORM sends, read from its SQL log
//! (`SQLALCHEMY_ECHO`). Lists without `ORDER BY` keep the original's FROM clauses, because SQLite's plan decides the
//! row order and the order is visible in the answers.

use crate::py::iso;
use serde_json::{json, Value};
use sqlx_core::query::query;
use sqlx_core::row::Row;
use sqlx_sqlite::{SqliteConnection, SqliteRow};

pub const SCHEMA: &str = r#"
CREATE TABLE IF NOT EXISTS users (
	id INTEGER NOT NULL,
	username VARCHAR(80) NOT NULL,
	email VARCHAR(100) NOT NULL,
	password BLOB,
	created_at DATETIME NOT NULL,
	updated_at DATETIME NOT NULL,
	bio VARCHAR(300),
	image VARCHAR(120),
	PRIMARY KEY (id),
	UNIQUE (username),
	UNIQUE (email)
);
CREATE TABLE IF NOT EXISTS tags (
	id INTEGER NOT NULL,
	tagname VARCHAR(100),
	PRIMARY KEY (id)
);
CREATE TABLE IF NOT EXISTS userprofile (
	id INTEGER NOT NULL,
	user_id INTEGER NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(user_id) REFERENCES users (id)
);
CREATE TABLE IF NOT EXISTS followers_assoc (
	follower INTEGER,
	followed_by INTEGER,
	FOREIGN KEY(follower) REFERENCES userprofile (user_id),
	FOREIGN KEY(followed_by) REFERENCES userprofile (user_id)
);
CREATE TABLE IF NOT EXISTS article (
	id INTEGER NOT NULL,
	slug TEXT,
	title VARCHAR(100) NOT NULL,
	description TEXT NOT NULL,
	body TEXT,
	"createdAt" DATETIME NOT NULL,
	"updatedAt" DATETIME NOT NULL,
	author_id INTEGER NOT NULL,
	PRIMARY KEY (id),
	UNIQUE (slug),
	FOREIGN KEY(author_id) REFERENCES userprofile (id)
);
CREATE TABLE IF NOT EXISTS favoritor_assoc (
	favoriter INTEGER,
	favorited_article INTEGER,
	FOREIGN KEY(favoriter) REFERENCES userprofile (id),
	FOREIGN KEY(favorited_article) REFERENCES article (id)
);
CREATE TABLE IF NOT EXISTS tag_assoc (
	tag INTEGER,
	article INTEGER,
	FOREIGN KEY(tag) REFERENCES tags (id),
	FOREIGN KEY(article) REFERENCES article (id)
);
CREATE TABLE IF NOT EXISTS comment (
	id INTEGER NOT NULL,
	body TEXT,
	"createdAt" DATETIME NOT NULL,
	"updatedAt" DATETIME NOT NULL,
	author_id INTEGER NOT NULL,
	article_id INTEGER NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(author_id) REFERENCES userprofile (id),
	FOREIGN KEY(article_id) REFERENCES article (id)
);
"#;

pub type Conn = SqliteConnection;
pub type DbResult<T> = Result<T, sqlx_core::error::Error>;

#[derive(Clone, Debug)]
pub struct User {
    pub id: i64,
    pub username: String,
    pub email: String,
    pub password: Option<Vec<u8>>,
    pub created_at: String,
    pub updated_at: String,
    pub bio: Option<String>,
    pub image: Option<String>,
}

pub const USER_COLS: &str = "users.id AS users_id, users.username AS users_username, users.email AS users_email, users.password AS users_password, users.created_at AS users_created_at, users.updated_at AS users_updated_at, users.bio AS users_bio, users.image AS users_image";

fn user_of(r: &SqliteRow) -> DbResult<User> {
    Ok(User {
        id: r.try_get("users_id")?,
        username: r.try_get("users_username")?,
        email: r.try_get("users_email")?,
        password: r.try_get("users_password")?,
        created_at: r.try_get("users_created_at")?,
        updated_at: r.try_get("users_updated_at")?,
        bio: r.try_get("users_bio")?,
        image: r.try_get("users_image")?,
    })
}

pub async fn user_by_id(c: &mut Conn, id: i64) -> DbResult<Option<User>> {
    let sql = format!("SELECT {USER_COLS} FROM users WHERE users.id = ?");
    match query(&sql).bind(id).fetch_optional(&mut *c).await? {
        Some(r) => Ok(Some(user_of(&r)?)),
        None => Ok(None),
    }
}

/// `User.query.filter_by(<column>=value).first()`; `column` is a fixed name.
pub async fn user_by(c: &mut Conn, column: &str, value: &str) -> DbResult<Option<User>> {
    let sql = format!("SELECT {USER_COLS} FROM users WHERE users.{column} = ? LIMIT ? OFFSET ?");
    match query(&sql).bind(value).bind(1i64).bind(0i64).fetch_optional(&mut *c).await? {
        Some(r) => Ok(Some(user_of(&r)?)),
        None => Ok(None),
    }
}

/// `user.profile`: the profile row of a user (every registered user has one).
pub async fn profile_id_of(c: &mut Conn, user_id: i64) -> DbResult<Option<i64>> {
    let r = query("SELECT userprofile.id AS userprofile_id, userprofile.user_id AS userprofile_user_id FROM userprofile WHERE ? = userprofile.user_id")
        .bind(user_id)
        .fetch_optional(&mut *c)
        .await?;
    match r {
        Some(r) => Ok(Some(r.try_get("userprofile_id")?)),
        None => Ok(None),
    }
}

pub async fn user_of_profile(c: &mut Conn, profile_id: i64) -> DbResult<Option<User>> {
    let r = query("SELECT userprofile.id AS userprofile_id, userprofile.user_id AS userprofile_user_id FROM userprofile WHERE userprofile.id = ?")
        .bind(profile_id)
        .fetch_optional(&mut *c)
        .await?;
    let Some(r) = r else { return Ok(None) };
    let uid: i64 = r.try_get("userprofile_user_id")?;
    user_by_id(c, uid).await
}

/// `UserProfile.is_following`.
pub async fn is_following(c: &mut Conn, me: i64, other: i64) -> DbResult<bool> {
    let n: i64 = query("SELECT count(*) AS count_1 FROM (SELECT userprofile.id AS userprofile_id, userprofile.user_id AS userprofile_user_id FROM userprofile, followers_assoc WHERE ? = followers_assoc.follower AND userprofile.id = followers_assoc.followed_by AND followers_assoc.followed_by = ?) AS anon_1")
        .bind(me)
        .bind(other)
        .fetch_one(&mut *c)
        .await?
        .try_get(0)?;
    Ok(n > 0)
}

/// The viewer of a request: `current_user` and its profile id.
#[derive(Clone, Debug)]
pub struct Viewer {
    pub user: User,
    pub profile_id: Option<i64>,
}

/// `ProfileSchema` dump of a user, `following` from the viewer's point of view (`UserProfile.following`).
pub async fn profile_json(c: &mut Conn, user: &User, viewer: Option<&Viewer>) -> DbResult<Value> {
    let following = match viewer {
        Some(v) => match (v.profile_id, profile_id_of(c, user.id).await?) {
            (Some(me), Some(other)) => is_following(c, me, other).await?,
            _ => false,
        },
        None => false,
    };
    Ok(json!({ "username": user.username, "email": user.email, "bio": user.bio, "image": user.image, "following": following }))
}

/// `UserSchema` dump.
pub fn user_json(user: &User, token: &str) -> Value {
    json!({ "user": {
        "username": user.username, "email": user.email, "bio": user.bio, "image": user.image, "token": token,
        "createdAt": iso(&user.created_at), "updatedAt": iso(&user.updated_at),
    } })
}

#[derive(Clone, Debug)]
pub struct Article {
    pub id: i64,
    pub slug: Option<String>,
    pub title: String,
    pub description: String,
    pub body: Option<String>,
    pub created_at: String,
    pub updated_at: String,
    pub author_id: i64,
}

pub const ARTICLE_COLS: &str = r#"article.id AS article_id, article.slug AS article_slug, article.title AS article_title, article.description AS article_description, article.body AS article_body, article."createdAt" AS "article_createdAt", article."updatedAt" AS "article_updatedAt", article.author_id AS article_author_id"#;

pub fn article_of(r: &SqliteRow) -> DbResult<Article> {
    Ok(Article {
        id: r.try_get("article_id")?,
        slug: r.try_get("article_slug")?,
        title: r.try_get("article_title")?,
        description: r.try_get("article_description")?,
        body: r.try_get("article_body")?,
        created_at: r.try_get("article_createdAt")?,
        updated_at: r.try_get("article_updatedAt")?,
        author_id: r.try_get("article_author_id")?,
    })
}

pub async fn article_by_id(c: &mut Conn, id: i64) -> DbResult<Option<Article>> {
    let sql = format!("SELECT {ARTICLE_COLS} FROM article WHERE article.id = ?");
    match query(&sql).bind(id).fetch_optional(&mut *c).await? {
        Some(r) => Ok(Some(article_of(&r)?)),
        None => Ok(None),
    }
}

/// `Article.query.filter_by(slug=slug).first()`.
pub async fn article_by_slug(c: &mut Conn, slug: &str) -> DbResult<Option<Article>> {
    let sql = format!("SELECT {ARTICLE_COLS} FROM article WHERE article.slug = ? LIMIT ? OFFSET ?");
    match query(&sql).bind(slug).bind(1i64).bind(0i64).fetch_optional(&mut *c).await? {
        Some(r) => Ok(Some(article_of(&r)?)),
        None => Ok(None),
    }
}

/// `Article.query.filter_by(slug=slug, author_id=...).first()`.
pub async fn article_by_slug_and_author(c: &mut Conn, slug: &str, author: Option<i64>) -> DbResult<Option<Article>> {
    let sql = format!("SELECT {ARTICLE_COLS} FROM article WHERE article.slug = ? AND article.author_id = ? LIMIT ? OFFSET ?");
    match query(&sql).bind(slug).bind(author).bind(1i64).bind(0i64).fetch_optional(&mut *c).await? {
        Some(r) => Ok(Some(article_of(&r)?)),
        None => Ok(None),
    }
}

/// How many articles this profile has favorited: `Article.favorited` counts these rows and compares with 1.
pub async fn favorite_rows_of(c: &mut Conn, profile_id: Option<i64>) -> DbResult<i64> {
    let sql = format!("SELECT count(*) AS count_1 FROM (SELECT {ARTICLE_COLS} FROM article JOIN favoritor_assoc AS favoritor_assoc_1 ON article.id = favoritor_assoc_1.favorited_article JOIN userprofile ON userprofile.id = favoritor_assoc_1.favoriter WHERE userprofile.id = ?) AS anon_1");
    query(&sql).bind(profile_id).fetch_one(&mut *c).await?.try_get(0)
}

/// `Article.is_favourite`: all articles crossed with the profile's favorite rows, so true when the profile favorited
/// anything at all (and an article exists).
pub async fn has_any_favorite(c: &mut Conn, profile_id: Option<i64>) -> DbResult<bool> {
    let sql = format!("SELECT count(*) AS count_1 FROM (SELECT {ARTICLE_COLS} FROM article, favoritor_assoc WHERE favoritor_assoc.favoriter = ?) AS anon_1");
    let n: i64 = query(&sql).bind(profile_id).fetch_one(&mut *c).await?.try_get(0)?;
    Ok(n > 0)
}

/// `ArticleSchema` dump, without the envelope.
pub async fn article_json(c: &mut Conn, a: &Article, viewer: Option<&Viewer>) -> DbResult<Value> {
    let author = match user_of_profile(c, a.author_id).await? {
        Some(u) => profile_json(c, &u, viewer).await?,
        None => Value::Null,
    };
    let tags: Vec<Option<String>> = query("SELECT tags.id AS tags_id, tags.tagname AS tags_tagname FROM tags, tag_assoc WHERE ? = tag_assoc.article AND tags.id = tag_assoc.tag")
        .bind(a.id)
        .fetch_all(&mut *c)
        .await?
        .iter()
        .map(|r| r.try_get("tags_tagname"))
        .collect::<DbResult<_>>()?;
    let count = query("SELECT userprofile.id AS userprofile_id, userprofile.user_id AS userprofile_user_id FROM userprofile, favoritor_assoc WHERE ? = favoritor_assoc.favorited_article AND userprofile.id = favoritor_assoc.favoriter")
        .bind(a.id)
        .fetch_all(&mut *c)
        .await?
        .len();
    let favorited = match viewer {
        Some(v) => favorite_rows_of(c, v.profile_id).await? == 1,
        None => false,
    };
    Ok(json!({
        "slug": a.slug, "title": a.title, "description": a.description, "body": a.body,
        "createdAt": iso(&a.created_at), "updatedAt": iso(&a.updated_at), "author": author,
        "tagList": tags, "favoritesCount": count, "favorited": favorited,
    }))
}

#[derive(Clone, Debug)]
pub struct Comment {
    pub id: i64,
    pub body: Option<String>,
    pub created_at: String,
    pub updated_at: String,
    pub author_id: i64,
}

pub const COMMENT_COLS: &str = r#"comment.id AS comment_id, comment.body AS comment_body, comment."createdAt" AS "comment_createdAt", comment."updatedAt" AS "comment_updatedAt", comment.author_id AS comment_author_id, comment.article_id AS comment_article_id"#;

pub fn comment_of(r: &SqliteRow) -> DbResult<Comment> {
    Ok(Comment {
        id: r.try_get("comment_id")?,
        body: r.try_get("comment_body")?,
        created_at: r.try_get("comment_createdAt")?,
        updated_at: r.try_get("comment_updatedAt")?,
        author_id: r.try_get("comment_author_id")?,
    })
}

/// `CommentSchema` dump, without the envelope.
pub async fn comment_json(c: &mut Conn, cm: &Comment, viewer: Option<&Viewer>) -> DbResult<Value> {
    let author = match user_of_profile(c, cm.author_id).await? {
        Some(u) => profile_json(c, &u, viewer).await?,
        None => Value::Null,
    };
    Ok(json!({
        "id": cm.id, "body": cm.body, "createdAt": iso(&cm.created_at), "updatedAt": iso(&cm.updated_at), "author": author,
    }))
}


/// SQLite's unique-constraint error (SQLAlchemy's `IntegrityError`).
pub fn is_integrity(e: &sqlx_core::error::Error) -> bool {
    match e {
        sqlx_core::error::Error::Database(d) => {
            let code = d.code().map(|c| c.to_string()).unwrap_or_default();
            code == "2067" || code == "1555" || code == "19" || code == "787" || code == "1299"
        }
        _ => false,
    }
}
