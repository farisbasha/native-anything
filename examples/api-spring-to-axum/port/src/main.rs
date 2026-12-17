//! RealWorld (Conduit) backend: an Axum port of gothinkster/spring-boot-realworld-example-app (Spring Boot 2.6,
//! MyBatis, SQLite). Same tables, same SQL, same answers, including Spring's 401, 400, 415, 405 and error pages.
//! The rules it follows are in packs/spring-to-axum of the rewrite-anything repository.

mod db;
mod handlers;
mod java;
mod spring;

use axum::extract::Request;
use axum::middleware::{from_fn, from_fn_with_state};
use axum::routing::{delete, get, post};
use axum::{Router, ServiceExt};
use sqlx_sqlite::{SqliteConnectOptions, SqliteJournalMode, SqlitePoolOptions};
use sqlx_sqlite::SqlitePool;
use std::str::FromStr;
use std::time::Duration;
use tower::Layer;

#[derive(Clone)]
pub struct AppState {
    pub db: SqlitePool,
}

fn router(st: AppState) -> Router {
    use handlers::*;
    Router::new()
        .route("/users", post(register))
        .route("/users/login", post(login))
        .route("/user", get(current_user).put(update_user))
        .route("/articles", get(list_articles).post(create_article))
        .route("/articles/feed", get(feed).put(update_article).delete(delete_article))
        .route("/articles/{slug}", get(get_article).put(update_article).delete(delete_article))
        .route("/articles/{slug}/favorite", post(favorite).delete(favorite))
        .route("/articles/{slug}/comments", get(list_comments).post(create_comment))
        .route("/articles/{slug}/comments/{id}", delete(delete_comment))
        .route("/profiles/{username}", get(get_profile))
        .route("/profiles/{username}/follow", post(follow).delete(follow))
        .route("/tags", get(tags))
        .fallback(spring::not_found)
        .method_not_allowed_fallback(spring::not_found)
        .with_state(st)
}

#[tokio::main]
async fn main() {
    let path = std::env::var("DB_PATH").unwrap_or_else(|_| "dev.db".into());
    // the original's SQLite file: rollback journal (the proof reads the file while the service runs), one writer
    let opts = SqliteConnectOptions::from_str(&format!("sqlite://{path}"))
        .expect("DB_PATH")
        .create_if_missing(true)
        .journal_mode(SqliteJournalMode::Delete)
        .busy_timeout(Duration::from_secs(3));
    let db = SqlitePoolOptions::new().max_connections(1).connect_with(opts).await.expect("open the SQLite file");
    sqlx_core::raw_sql::raw_sql(db::MIGRATION).execute(&db).await.expect("create the tables");
    let st = AppState { db };
    // Spring's filters see the raw path (Spring Security permits `/tags`, not `/tags/`); only the router matches with
    // one trailing slash removed, as Spring MVC 5 did. Outermost first: Tomcat, firewall and CORS, error page, security, OPTIONS, router.
    let routes = tower::util::MapRequestLayer::new(spring::strip_trailing_slash).layer(router(st.clone()));
    let app = tower::ServiceBuilder::new()
        .layer(from_fn(spring::front))
        .layer(from_fn(spring::boot_error_page))
        .layer(from_fn_with_state(st, spring::security))
        .layer(from_fn(spring::options))
        .service(routes);
    let port = std::env::var("PORT").unwrap_or_else(|_| "8080".into());
    let listener = tokio::net::TcpListener::bind(format!("0.0.0.0:{port}")).await.expect("bind");
    println!("listening on {port}");
    axum::serve(listener, ServiceExt::<Request>::into_make_service(app)).await.expect("serve");
}
