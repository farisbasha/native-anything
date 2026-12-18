//! RealWorld (Conduit) backend: an Axum port of gothinkster/flask-realworld-example-app (Flask 2.0, SQLAlchemy 1.3,
//! marshmallow 2, flask-jwt-extended 3, SQLite). Same tables, same statements, same answers, including the original's
//! error pages and quirks. The rules it follows are in packs/flask-to-axum of the rewrite-anything repository.

mod cors;
mod db;
mod errors;
mod handlers;
mod jwt;
mod marsh;
mod py;
mod slug;

use axum::extract::{DefaultBodyLimit, Request};
use axum::http::{header, HeaderValue, Method, Uri};
use axum::middleware::{from_fn, Next};
use axum::response::Response;
use axum::routing::{delete, get, post};
use axum::{Router, ServiceExt};
use sqlx_sqlite::{SqliteConnectOptions, SqliteJournalMode, SqlitePool, SqlitePoolOptions};
use std::str::FromStr;
use std::time::Duration;

#[derive(Clone)]
pub struct AppState {
    pub db: SqlitePool,
}

/// The original's URL rules and their methods; `*` is one path segment (Werkzeug's default converter).
const RULES: &[(&str, &[&str])] = &[
    ("/api/users", &["POST"]),
    ("/api/users/login", &["POST"]),
    ("/api/user", &["GET", "PUT"]),
    ("/api/profiles/*", &["GET"]),
    ("/api/profiles/*/follow", &["POST", "DELETE"]),
    ("/api/articles", &["GET", "POST"]),
    ("/api/articles/*", &["PUT", "DELETE", "GET"]),
    ("/api/articles/*/favorite", &["POST", "DELETE"]),
    ("/api/articles/feed", &["GET"]),
    ("/api/tags", &["GET"]),
    ("/api/articles/*/comments", &["GET", "POST"]),
    ("/api/articles/*/comments/*", &["DELETE"]),
];

/// Every method of every rule whose path matches, with the HEAD and OPTIONS that Flask adds; empty when none matches.
fn allowed(path: &str) -> Vec<&'static str> {
    let segs: Vec<&str> = path.split('/').collect();
    let mut out: Vec<&'static str> = Vec::new();
    for (rule, methods) in RULES {
        let parts: Vec<&str> = rule.split('/').collect();
        if parts.len() == segs.len() && parts.iter().zip(&segs).all(|(r, s)| if *r == "*" { !s.is_empty() } else { r == s }) {
            for m in *methods {
                if !out.contains(m) {
                    out.push(m);
                }
                if *m == "GET" && !out.contains(&"HEAD") {
                    out.push("HEAD");
                }
            }
        }
    }
    if !out.is_empty() {
        out.push("OPTIONS");
        out.sort();
    }
    out
}

/// In front of the router: `url_map.strict_slashes = False` (one trailing slash is ignored) and Flask's automatic
/// OPTIONS answer (200, empty, `Allow`). After it: Axum puts its own `Allow` on a 405; the original's goes there.
async fn front(mut req: Request, next: Next) -> Response {
    let path = req.uri().path().to_string();
    if path.len() > 1 && path.ends_with('/') && !path.ends_with("//") {
        let stripped = &path[..path.len() - 1];
        let pq = match req.uri().query() {
            Some(q) => format!("{stripped}?{q}"),
            None => stripped.to_string(),
        };
        if let Ok(u) = Uri::from_str(&pq) {
            *req.uri_mut() = u;
        }
    }
    let methods = allowed(req.uri().path());
    let origin = req.headers().get(header::ORIGIN).and_then(|v| v.to_str().ok()).map(str::to_string);
    if req.method() == Method::OPTIONS && !methods.is_empty() {
        let preflight = req.headers().get(header::ACCESS_CONTROL_REQUEST_METHOD).and_then(|v| v.to_str().ok()).map(str::to_uppercase);
        let asked = req.headers().get(header::ACCESS_CONTROL_REQUEST_HEADERS).and_then(|v| v.to_str().ok()).map(str::to_string);
        let mut r = errors::empty_200();
        r.headers_mut().insert(header::ALLOW, HeaderValue::from_str(&methods.join(", ")).expect("allow"));
        cors::apply(&mut r, origin.as_deref(), preflight.as_deref(), asked.as_deref());
        return r;
    }
    let mut r = next.run(req).await;
    if r.status() == 405 {
        // Werkzeug raises 405 while matching, before a blueprint is chosen: no blueprint `after_request`, no CORS.
        r.headers_mut().insert(header::ALLOW, HeaderValue::from_str(&methods.join(", ")).expect("allow"));
    } else if !methods.is_empty() {
        // Matched a rule of the user, profile or articles blueprint: flask-cors' `after_request` runs, also on 4xx/5xx.
        cors::apply(&mut r, origin.as_deref(), None, None);
    }
    r
}

async fn not_found() -> Response {
    errors::page(404)
}

async fn not_allowed() -> Response {
    errors::page(405)
}

fn router(st: AppState) -> Router {
    use handlers::*;
    Router::new()
        .route("/api/users", post(register))
        .route("/api/users/login", post(login))
        .route("/api/user", get(current_user).put(update_user))
        .route("/api/profiles/{username}", get(get_profile))
        .route("/api/profiles/{username}/follow", post(follow).delete(unfollow))
        .route("/api/articles", get(list_articles).post(create_article))
        .route("/api/articles/feed", get(feed).put(update_feed_slug).delete(delete_feed_slug))
        .route("/api/articles/{slug}", get(get_article).put(update_article).delete(delete_article))
        .route("/api/articles/{slug}/favorite", post(favorite).delete(unfavorite))
        .route("/api/tags", get(tags))
        .route("/api/articles/{slug}/comments", get(list_comments).post(create_comment))
        .route("/api/articles/{slug}/comments/{cid}", delete(delete_comment))
        .fallback(not_found)
        .method_not_allowed_fallback(not_allowed)
        .layer(DefaultBodyLimit::disable())
        .with_state(st)
}

#[tokio::main]
async fn main() {
    // DATABASE_URL as the original reads it: sqlite:////data/axum.db
    let url = std::env::var("DATABASE_URL").unwrap_or_else(|_| "sqlite:////data/conduit.db".into());
    let path = url.strip_prefix("sqlite:///").unwrap_or(&url).to_string();
    // SQLite as Python's sqlite3 module opens it for the original: rollback journal, no foreign key enforcement
    let opts = SqliteConnectOptions::from_str(&format!("sqlite://{path}"))
        .expect("DATABASE_URL")
        .create_if_missing(true)
        .foreign_keys(false)
        .journal_mode(SqliteJournalMode::Delete)
        .busy_timeout(Duration::from_secs(5));
    let db = SqlitePoolOptions::new().max_connections(1).connect_with(opts).await.expect("open the SQLite file");
    sqlx_core::raw_sql::raw_sql(db::SCHEMA).execute(&db).await.expect("create the tables");
    let port = std::env::var("PORT").unwrap_or_else(|_| "8080".into());
    let listener = tokio::net::TcpListener::bind(format!("0.0.0.0:{port}")).await.expect("bind");
    println!("listening on {port}");
    let app = tower::ServiceBuilder::new().layer(from_fn(front)).service(router(AppState { db }));
    axum::serve(listener, ServiceExt::<Request>::into_make_service(app)).await.expect("serve");
}
