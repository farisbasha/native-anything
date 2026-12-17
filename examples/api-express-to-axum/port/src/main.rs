//! RealWorld (Conduit) backend: an Axum port of TonyMckes/conduit-realworld-example-app (Express 5 + Sequelize).
//! Same tables, same routes, same answers, including the original's error texts. See the pack
//! packs/express-to-axum in the rewrite-anything repository for the rules this port follows.

mod auth;
mod db;
mod errors;
mod express;
mod handlers;
mod js;
mod jwt;
mod v8json;

use axum::extract::Request;
use axum::middleware::from_fn;
use axum::routing::{get, post};
use axum::{Router, ServiceExt};
use sqlx_postgres::{PgConnectOptions, PgPoolOptions};
use sqlx_postgres::PgPool;
use std::time::Duration;
use tower::{Layer, ServiceBuilder};

#[derive(Clone)]
pub struct AppState {
    pub db: PgPool,
}

fn env(k: &str, d: &str) -> String {
    std::env::var(k).unwrap_or_else(|_| d.to_string())
}

async fn connect() -> PgPool {
    // the original's config/config.js: DEV_DB_* variables
    let opts = PgConnectOptions::new()
        .host(&env("DEV_DB_HOSTNAME", "127.0.0.1"))
        .port(env("DEV_DB_PORT", "5432").parse().unwrap_or(5432))
        .username(&env("DEV_DB_USERNAME", "postgres"))
        .password(&env("DEV_DB_PASSWORD", ""))
        .database(&env("DEV_DB_NAME", "postgres"));
    loop {
        match PgPoolOptions::new().max_connections(10).acquire_timeout(Duration::from_secs(10)).connect_with(opts.clone()).await {
            Ok(p) => return p,
            Err(e) => {
                eprintln!("database not ready: {e}");
                tokio::time::sleep(Duration::from_millis(500)).await;
            }
        }
    }
}

pub fn router(state: AppState) -> Router {
    use handlers::*;
    Router::new()
        .route("/", get(root))
        .route("/api/users", post(sign_up))
        .route("/api/users/login", post(sign_in))
        .route("/api/user", get(current_user).put(update_user))
        .route("/api/articles", get(all_articles).post(create_article))
        // Express tries routes in order: GET /feed wins, but PUT and DELETE /feed reach the :slug routes with slug
        // "feed". Axum picks the static path for every method, so the static path carries those handlers too.
        .route("/api/articles/feed", get(articles_feed).put(update_article).delete(delete_article))
        .route("/api/articles/{slug}", get(single_article).put(update_article).delete(delete_article))
        .route("/api/articles/{slug}/favorite", post(favorite_toggler).delete(favorite_toggler))
        .route("/api/articles/{slug}/comments", get(all_comments).post(create_comment))
        .route("/api/articles/{slug}/comments/{id}", axum::routing::delete(delete_comment))
        .route("/api/profiles/{username}", get(get_profile))
        .route("/api/profiles/{username}/follow", post(follow_toggler).delete(follow_toggler))
        .route("/api/tags", get(tags))
        .fallback(express::not_found)
        .method_not_allowed_fallback(express::not_found)
        .with_state(state)
}

fn main() {
    // A body may nest 100 kB deep; dropping such a value recurses, so the workers get a large stack.
    tokio::runtime::Builder::new_multi_thread()
        .enable_all()
        .thread_stack_size(64 * 1024 * 1024)
        .build()
        .expect("runtime")
        .block_on(serve());
}

async fn serve() {
    let db = connect().await;
    // sequelize.sync(): create the tables the models describe
    if let Err(e) = sqlx_core::raw_sql::raw_sql(db::SCHEMA).execute(&db).await {
        eprintln!("Unable to connect to the database: {e}");
    }
    let app = router(AppState { db });
    // cors() and express.json() run before routing; Express' path matching rewrites the path for Axum's router
    let rewritten = tower::util::MapRequestLayer::new(express::express_path).layer(app);
    let svc = ServiceBuilder::new().layer(from_fn(express::cors)).layer(from_fn(express::express_json)).service(rewritten);
    let port = env("PORT", "3001");
    let listener = tokio::net::TcpListener::bind(format!("0.0.0.0:{port}")).await.expect("bind");
    println!("Server running on http://localhost:{port}");
    axum::serve(listener, ServiceExt::<Request>::into_make_service(svc)).await.expect("serve");
}
