//! RealWorld (Conduit) backend: an Axum port of f1amy/laravel-realworld-example-app (Laravel 9, Eloquent, PostgreSQL),
//! with the mail and webhook side effects of the proof's fixture patch. The rules it follows are in
//! packs/laravel-to-axum of the rewrite-anything repository.

mod cors;
mod db;
mod effects;
mod errors;
mod handlers;
mod input;
mod jwt;
mod php;
mod slug;
mod validate;

use axum::extract::{DefaultBodyLimit, Request};
use axum::http::{header, HeaderValue, Method, Uri};
use axum::middleware::{from_fn, Next};
use axum::response::Response;
use axum::routing::{delete, get, post};
use axum::{Router, ServiceExt};
use sqlx_postgres::{PgConnectOptions, PgPool, PgPoolOptions};
use std::str::FromStr;
use std::time::Duration;

#[derive(Clone)]
pub struct AppState {
    pub db: PgPool,
}

/// `config/hashing.php`: `BCRYPT_ROUNDS`, 10 by default.
pub fn bcrypt_rounds() -> u32 {
    std::env::var("BCRYPT_ROUNDS").ok().and_then(|v| v.parse().ok()).unwrap_or(10)
}

/// `routes/api.php` under the `api` prefix: the methods of each URI (GET routes answer HEAD too). `*` is one segment.
const ROUTES: &[(&str, &[&str])] = &[
    ("/api/user", &["GET", "HEAD", "PUT"]),
    ("/api/users/login", &["POST"]),
    ("/api/users", &["POST"]),
    ("/api/profiles/*/follow", &["POST", "DELETE"]),
    ("/api/profiles/*", &["GET", "HEAD"]),
    ("/api/articles/feed", &["GET", "HEAD"]),
    ("/api/articles", &["GET", "HEAD", "POST"]),
    ("/api/articles/*", &["PUT", "DELETE", "GET", "HEAD"]),
    ("/api/articles/*/comments", &["POST", "GET", "HEAD"]),
    ("/api/articles/*/comments/*", &["DELETE"]),
    ("/api/articles/*/favorite", &["POST", "DELETE"]),
    ("/api/tags", &["GET", "HEAD"]),
];

/// `Router::$verbs`: the order of the methods Laravel lists in `Allow`.
const VERBS: &[&str] = &["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"];

/// The methods of every route whose URI matches the path, in `Router::$verbs` order.
fn methods_for(path: &str) -> Vec<&'static str> {
    let segs: Vec<&str> = path.split('/').collect();
    let mut found: Vec<&'static str> = Vec::new();
    for (uri, methods) in ROUTES {
        let parts: Vec<&str> = uri.split('/').collect();
        if parts.len() == segs.len() && parts.iter().zip(&segs).all(|(p, s)| if *p == "*" { !s.is_empty() } else { p == s }) {
            found.extend(methods.iter().copied());
        }
    }
    VERBS.iter().copied().filter(|v| found.contains(v)).collect()
}

/// In front of the router: the route matcher's `rtrim($path, '/')`, the global `HandleCors` preflight answer, and
/// `RouteCollection::getRouteForMethods` for OPTIONS (200, empty, `Allow` without spaces) and other methods (405).
async fn front(mut req: Request, next: Next) -> Response {
    let path = req.uri().path().to_string();
    let trimmed = path.trim_end_matches('/');
    let trimmed = if trimmed.is_empty() { "/" } else { trimmed };
    if trimmed != path {
        let pq = match req.uri().query() {
            Some(q) => format!("{trimmed}?{q}"),
            None => trimmed.to_string(),
        };
        if let Ok(u) = Uri::from_str(&pq) {
            *req.uri_mut() = u;
        }
    }
    let p = req.uri().path().to_string();
    let methods = methods_for(&p);
    let cors_path = cors::matches(&p);
    let origin = req.headers().get(header::ORIGIN).cloned();
    if req.method() == Method::OPTIONS {
        if cors_path && req.headers().contains_key(header::ACCESS_CONTROL_REQUEST_METHOD) {
            let asked = req.headers().get(header::ACCESS_CONTROL_REQUEST_METHOD).cloned();
            let mut r = errors::raw(204, "text/html; charset=UTF-8", Vec::new());
            r.headers_mut().remove(header::CONTENT_TYPE); // a bare Symfony `new Response()` with 204 has none
            cors::preflight(&mut r, origin.as_ref(), asked.as_ref());
            cors::symfony_cache_control(&mut r);
            return r;
        }
        if !methods.is_empty() {
            let mut r = errors::raw(200, "text/html; charset=UTF-8", Vec::new());
            r.headers_mut().insert(header::ALLOW, HeaderValue::from_str(&methods.join(",")).expect("allow"));
            if cors_path {
                cors::vary(r.headers_mut(), "Access-Control-Request-Method");
                cors::actual(&mut r, origin.as_ref());
            }
            cors::symfony_cache_control(&mut r);
            return r;
        }
    }
    let is_options = req.method() == Method::OPTIONS;
    let method = req.method().as_str().to_string();
    let mut r = next.run(req).await;
    if r.status() == 405 {
        let others: Vec<&str> = methods.iter().copied().filter(|m| *m != method).collect();
        r = errors::http_exception(
            405,
            &format!("The {method} method is not supported for this route. Supported methods: {}.", others.join(", ")),
        );
        r.headers_mut().insert(header::ALLOW, HeaderValue::from_str(&others.join(", ")).expect("allow"));
    }
    // HandleCors is global middleware: it also wraps the 404, 405 and rendered-exception answers of a matching path.
    if cors_path {
        if is_options {
            cors::vary(r.headers_mut(), "Access-Control-Request-Method");
        }
        cors::actual(&mut r, origin.as_ref());
    }
    cors::symfony_cache_control(&mut r);
    r
}

async fn not_found() -> Response {
    errors::http_exception(404, "")
}

async fn not_allowed() -> Response {
    errors::raw(405, "application/json", Vec::new())
}

fn router(st: AppState) -> Router {
    use handlers::*;
    Router::new()
        .route("/api/user", get(current_user).put(update_user))
        .route("/api/users/login", post(login))
        .route("/api/users", post(register))
        .route("/api/profiles/{username}/follow", post(follow).delete(unfollow))
        .route("/api/profiles/{username}", get(get_profile))
        .route("/api/articles/feed", get(feed).put(update_feed_slug).delete(delete_feed_slug))
        .route("/api/articles", get(list_articles).post(create_article))
        .route("/api/articles/{slug}", get(get_article).put(update_article).delete(delete_article))
        .route("/api/articles/{slug}/comments", get(list_comments).post(create_comment))
        .route("/api/articles/{slug}/comments/{id}", delete(delete_comment))
        .route("/api/articles/{slug}/favorite", post(favorite).delete(unfavorite))
        .route("/api/tags", get(tags))
        .fallback(not_found)
        .method_not_allowed_fallback(not_allowed)
        .layer(DefaultBodyLimit::disable())
        .with_state(st)
}

#[tokio::main]
async fn main() {
    let url = std::env::var("DATABASE_URL").unwrap_or_else(|_| "postgres://postgres:postgres@127.0.0.1:5432/conduit".into());
    let opts = PgConnectOptions::from_str(&url).expect("DATABASE_URL").options([("timezone", "UTC")]);
    let db = loop {
        match PgPoolOptions::new().max_connections(10).acquire_timeout(Duration::from_secs(60)).connect_with(opts.clone()).await {
            Ok(p) => break p,
            Err(e) => {
                eprintln!("database not ready: {e}");
                tokio::time::sleep(Duration::from_millis(500)).await;
            }
        }
    };
    sqlx_core::raw_sql::raw_sql(db::SCHEMA).execute(&db).await.expect("create the tables");
    let port = std::env::var("PORT").unwrap_or_else(|_| "8000".into());
    let listener = tokio::net::TcpListener::bind(format!("0.0.0.0:{port}")).await.expect("bind");
    println!("listening on {port}");
    let app = tower::ServiceBuilder::new().layer(from_fn(front)).service(router(AppState { db }));
    axum::serve(listener, ServiceExt::<Request>::into_make_service(app)).await.expect("serve");
}
