//! RealWorld (Conduit) backend: an Axum port of c4ffein/realworld-django-ninja (Django 5.2, django-ninja, PostgreSQL),
//! with the mail and webhook side effects of the proof's fixture patch. The rules it follows are in
//! packs/django-to-axum of the rewrite-anything repository.

mod auth;
mod db;
mod effects;
mod errors;
mod handlers;
mod ninja;
mod text;

use axum::extract::Request;
use axum::http::{header, HeaderMap, HeaderValue};
use axum::middleware::{from_fn, Next};
use axum::response::{IntoResponse, Response};
use axum::routing::{delete, get, post};
use axum::Router;
use serde_json::json;
use sqlx_postgres::{PgConnectOptions, PgPool, PgPoolOptions};
use std::str::FromStr;
use std::time::Duration;

#[derive(Clone)]
pub struct AppState {
    pub db: PgPool,
}

/// Django resolves a path to one URL pattern, then the view answers 405 for a method it does not have. The methods of
/// each pattern, for the `Allow` header. `*` is one path segment.
const PATTERNS: &[(&str, &[&str])] = &[
    ("/api/users", &["POST"]),
    ("/api/users/login", &["POST"]),
    ("/api/user", &["GET", "PUT"]),
    ("/api/profiles/*", &["GET"]),
    ("/api/profiles/*/follow", &["POST", "DELETE"]),
    ("/api/articles/feed", &["GET"]),
    ("/api/articles", &["GET", "POST"]),
    ("/api/articles/*", &["GET", "PUT", "DELETE"]),
    ("/api/articles/*/favorite", &["POST", "DELETE"]),
    ("/api/tags", &["GET"]),
    ("/api/articles/*/comments", &["GET", "POST"]),
    ("/api/articles/*/comments/*", &["DELETE"]),
];

fn pattern_of(path: &str) -> Option<&'static [&'static str]> {
    let segs: Vec<&str> = path.split('/').collect();
    PATTERNS.iter().find_map(|(p, m)| {
        let t: Vec<&str> = p.split('/').collect();
        (t.len() == segs.len() && t.iter().zip(&segs).all(|(a, b)| if *a == "*" { !b.is_empty() } else { a == b })).then_some(*m)
    })
}

/// Unmatched by the router: Django's 404 page, or the view's 405 for a pattern that has other methods.
async fn fallback(req: Request) -> Response {
    match pattern_of(req.uri().path()) {
        Some(methods) => errors::html_response(405, "Method not allowed".into(), vec![("x-django-allow", methods.join(", "))]),
        None => errors::html_response(404, errors::NOT_FOUND_PAGE.into(), vec![]),
    }
}

/// A 403 names the resource after the URL (`_resource_from_path`), which only this layer still knows.
async fn forbidden_by_path(req: Request, next: Next) -> Response {
    let path = req.uri().path().to_string();
    let r = next.run(req).await;
    if r.extensions().get::<errors::ForbiddenMark>().is_some() {
        return errors::json_response(403, json!({ "errors": { errors::resource_from_path(&path): ["forbidden"] } }));
    }
    r
}

fn router(st: AppState) -> Router {
    use handlers::*;
    Router::new()
        .route("/api/users", post(register))
        .route("/api/users/login", post(login))
        .route("/api/user", get(current_user).put(update_user))
        .route("/api/profiles/{username}", get(get_profile))
        .route("/api/profiles/{username}/follow", post(follow).delete(unfollow))
        .route("/api/articles/feed", get(feed))
        .route("/api/articles", get(list_articles).post(create_article))
        .route("/api/articles/{slug}", get(get_article).put(update_article).delete(delete_article))
        .route("/api/articles/{slug}/favorite", post(favorite).delete(unfavorite))
        .route("/api/tags", get(tags))
        .route("/api/articles/{slug}/comments", get(list_comments).post(create_comment))
        .route("/api/articles/{slug}/comments/{id}", delete(delete_comment))
        .fallback(fallback)
        .method_not_allowed_fallback(fallback)
        .layer(from_fn(forbidden_by_path))
        .layer(from_fn(strip_allow_from_axum))
        .layer(from_fn(django_middleware))
        .with_state(st)
}

/// The response half of the original's `MIDDLEWARE` (config/settings.py), on every answer, 404 and 405 pages
/// included: `CorsMiddleware` (django-cors-headers, `CORS_ORIGIN_ALLOW_ALL = True`) patches `Vary: origin` whether or
/// not the request has an `Origin`, and sends `Access-Control-Allow-Origin: *` when it has one;
/// `XFrameOptionsMiddleware` sets `X-Frame-Options: DENY` and `SecurityMiddleware` sets
/// `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin` and `Cross-Origin-Opener-Policy: same-origin`
/// (Django 5.2 defaults), each only when the answer does not have it yet. Rules headers.01 and headers.02 of
/// packs/django-to-axum.
async fn django_middleware(req: Request, next: Next) -> Response {
    let has_origin = req.headers().contains_key(header::ORIGIN);
    let mut r = next.run(req).await;
    let h = r.headers_mut();
    patch_vary(h, "origin");
    if has_origin {
        h.entry(header::ACCESS_CONTROL_ALLOW_ORIGIN).or_insert(HeaderValue::from_static("*"));
    }
    h.entry(header::X_FRAME_OPTIONS).or_insert(HeaderValue::from_static("DENY"));
    h.entry(header::X_CONTENT_TYPE_OPTIONS).or_insert(HeaderValue::from_static("nosniff"));
    h.entry(header::REFERRER_POLICY).or_insert(HeaderValue::from_static("same-origin"));
    h.entry("cross-origin-opener-policy").or_insert(HeaderValue::from_static("same-origin"));
    r
}

/// `django.utils.cache.patch_vary_headers`: add a name to `Vary` unless it is there (case-insensitive), one header.
pub fn patch_vary(h: &mut HeaderMap, name: &str) {
    let mut names: Vec<String> = h
        .get_all(header::VARY)
        .iter()
        .filter_map(|v| v.to_str().ok())
        .flat_map(|v| v.split(','))
        .map(|x| x.trim().to_string())
        .filter(|x| !x.is_empty())
        .collect();
    if names.iter().any(|x| x == "*" || x.eq_ignore_ascii_case(name)) {
        return;
    }
    names.push(name.to_string());
    if let Ok(v) = HeaderValue::from_str(&names.join(", ")) {
        h.insert(header::VARY, v);
    }
}

/// Axum adds its own `Allow` on the method-not-allowed path, after the fallback ran; the fallback leaves Django's
/// value in `x-django-allow`, and this layer puts it in place of Axum's.
async fn strip_allow_from_axum(req: Request, next: Next) -> Response {
    let mut r = next.run(req).await.into_response();
    let h = r.headers_mut();
    h.remove(axum::http::header::ALLOW);
    if let Some(v) = h.remove("x-django-allow") {
        h.insert(axum::http::header::ALLOW, v);
    }
    r
}

#[tokio::main]
async fn main() {
    let url = std::env::var("DATABASE_URL").unwrap_or_else(|_| "postgres://postgres:postgres@127.0.0.1:5432/conduit".into());
    let opts = PgConnectOptions::from_str(&url).expect("DATABASE_URL").options([("timezone", "UTC")]);
    let db = loop {
        match PgPoolOptions::new().max_connections(20).acquire_timeout(Duration::from_secs(60)).connect_with(opts.clone()).await {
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
    axum::serve(listener, router(AppState { db })).await.expect("serve");
}
