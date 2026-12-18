//! The JSON API of Ruby China (Rails 8, Doorkeeper, Devise, CanCan, jbuilder) on Axum, Tokio and sqlx. The rules it
//! follows are in packs/rails-to-axum of the rewrite-anything repository. Rails routes and answers its own way (the
//! 404 pages, `ActionNotFound`, the catch-all `ResourceNotFound`, Doorkeeper's 401), so one Axum fallback service
//! takes every request and dispatches with the original's route table.

mod config;
mod ctx;
mod db;
mod frame;
mod markdown;
mod models;
mod oauth;
mod params;
mod rails;
mod routes;
mod topics;
mod views;

use axum::body::{Body, Bytes};
use axum::extract::{DefaultBodyLimit, State};
use axum::http::{header, HeaderMap, HeaderValue, Method, StatusCode, Uri};
use axum::response::Response;
use axum::Router;
use rails::E;
use sqlx_postgres::{PgConnectOptions, PgPool, PgPoolOptions};
use std::str::FromStr;
use std::time::Duration;

#[derive(Clone)]
struct AppState {
    db: PgPool,
}

fn respond(status: u16, content_type: Option<&str>, body: Vec<u8>) -> Response {
    let len = body.len();
    let mut r = Response::new(Body::from(body));
    r.extensions_mut().insert(frame::BodyLen(len));
    *r.status_mut() = StatusCode::from_u16(status).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR);
    if let Some(ct) = content_type {
        r.headers_mut().insert(header::CONTENT_TYPE, HeaderValue::from_str(ct).expect("content type"));
    }
    r
}

fn json(status: u16, v: &serde_json::Value) -> Response {
    respond(status, Some("application/json; charset=utf-8"), rails::rails_json(v))
}

/// `ActionDispatch::PublicExceptions`: `public/<status>.html`, or `{status, error}` for a client that accepts JSON.
fn public_error(accept: &str, status: u16, text: &str) -> Response {
    if accept.to_lowercase().contains("json") {
        return respond(status, Some("application/json; charset=UTF-8"), rails::rails_json(&serde_json::json!({ "status": status, "error": text })));
    }
    let page = match status {
        400 => include_str!("../public/400.html"),
        404 => include_str!("../public/404.html"),
        422 => include_str!("../public/422.html"),
        _ => include_str!("../public/500.html"),
    };
    respond(status, Some("text/html; charset=UTF-8"), page.as_bytes().to_vec())
}

/// How far into the stack the original made the answer for this error: Doorkeeper's `head`, the controllers'
/// `rescue_from ... render`, or ShowExceptions.
fn error_kind(e: &E) -> frame::Kind {
    match e {
        E::Unauthorized(_) => frame::Kind::Head,
        E::BadRequest | E::Server(_) => frame::Kind::Exception,
        _ => frame::Kind::Rendered,
    }
}

fn render_error(accept: &str, e: E) -> Response {
    match e {
        E::Unauthorized(reason) => {
            let mut r = respond(401, Some("text/html"), Vec::new());
            // Doorkeeper::OAuth::ErrorResponse#headers
            r.headers_mut().insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
            let v = format!("Bearer realm=\"Homeland\", error=\"invalid_token\", error_description=\"{reason}\"");
            r.headers_mut().insert(header::WWW_AUTHENTICATE, HeaderValue::from_str(&v).expect("www-authenticate"));
            r
        }
        E::ParamMissing(m) => json(400, &serde_json::json!({ "error": "ParameterInvalid", "message": m })),
        E::RecordInvalid(m) => json(400, &serde_json::json!({ "error": "RecordInvalid", "message": m })),
        E::AccessDenied(m) => {
            let m = if m.is_empty() { "Api::V3::ApplicationController::AccessDenied".to_string() } else { m };
            json(403, &serde_json::json!({ "error": "AccessDenied", "message": m }))
        }
        E::NotFound => json(404, &serde_json::json!({ "error": "ResourceNotFound" })),
        E::BadRequest => public_error(accept, 400, "Bad Request"),
        E::Server(m) => {
            eprintln!("500: {m}");
            public_error(accept, 500, "Internal Server Error")
        }
    }
}

/// Rack::Cors (first in the stack), then the application, then the headers of the layers the answer passed.
async fn dispatch(State(st): State<AppState>, method: Method, uri: Uri, headers: HeaderMap, body: Bytes) -> Response {
    if let Some(r) = frame::preflight(&method, uri.path(), &headers) {
        return r;
    }
    let accept = headers.get(header::ACCEPT).map(|v| String::from_utf8_lossy(v.as_bytes()).into_owned()).unwrap_or_default();
    // `params[:format]`: a `format` query parameter or a `.ext` on the last segment (`(.:format)` in every route)
    let format_param = uri.query().is_some_and(|q| q.split('&').any(|kv| kv.split('=').next() == Some("format")))
        || uri.path().rsplit('/').next().is_some_and(|seg| seg.contains('.'));
    let has_origin = headers.contains_key(header::ORIGIN);
    let (mut r, kind) = app(st, method, uri.clone(), headers, body).await;
    frame::app(&mut r, kind, &accept, format_param);
    frame::cors(&mut r, uri.path(), has_origin);
    r
}

async fn app(st: AppState, method: Method, uri: Uri, headers: HeaderMap, body: Bytes) -> (Response, frame::Kind) {
    let h = |k: &str| headers.get(k).map(|v| String::from_utf8_lossy(v.as_bytes()).into_owned());
    let accept = h("accept").unwrap_or_default();
    let fail = |e: E| {
        let k = error_kind(&e);
        (render_error(&accept, e), k)
    };
    let url = uri.path().trim_end_matches('/');
    let url = if url.is_empty() { "/".to_string() } else { url.to_string() };
    let m = if method == Method::HEAD { "GET".to_string() } else { method.as_str().to_uppercase() };
    let mut conn = match st.db.acquire().await {
        Ok(c) => c,
        Err(e) => return fail(E::from(e)),
    };
    if url == "/oauth/token" && m == "POST" {
        let params = match params::build(uri.query(), &h("content-type").unwrap_or_default(), &body, &[]) {
            Ok(p) => p,
            Err(e) => return fail(e),
        };
        return match oauth::token(&mut conn, h("authorization").as_deref(), &params).await {
            Ok(o) => {
                let mut r = respond(o.status, Some("application/json; charset=utf-8"), serde_json::to_vec(&o.body).expect("json"));
                for (k, v) in o.headers {
                    r.headers_mut().insert(k, HeaderValue::from_str(&v).expect("header"));
                }
                if o.session_reset {
                    frame::session_cookie(&mut r);
                }
                (r, if o.rendered { frame::Kind::Rendered } else { frame::Kind::Head })
            }
            Err(e) => fail(e),
        };
    }
    let hit = routes::ROUTES.iter().find_map(|r| r.pattern.captures(&url).filter(|_| r.methods.contains(&m.as_str())).map(|c| (r, c)));
    let Some((route, caps)) = hit else {
        // the web application's routes: a single path segment is a user page there, a 404 with an empty body
        let segs: Vec<&str> = url.split('/').collect();
        if segs.len() == 2 && !segs[1].is_empty() {
            let json_ct = accept.to_lowercase().contains("json");
            // UsersController#show: the before_action sets the user_id cookie, then `head :not_found` for JSON
            let mut r = respond(404, if json_ct { Some("application/json") } else { None }, Vec::new());
            frame::user_id_cookie(&mut r);
            return (r, frame::Kind::Head);
        }
        // any other path outside /api: the web app's last route, `match "*path", to: "home#error_404"`, whose
        // `render_optional_error_file` answers a JSON client with `render body: nil` (404, empty, text/plain); the HTML
        // error page for a browser is not ported. Rule headers.07.
        if !url.starts_with("/api/") && accept.to_lowercase().contains("json") {
            return (respond(404, Some("text/plain; charset=utf-8"), Vec::new()), frame::Kind::Rendered);
        }
        return (public_error(&accept, 404, "Not Found"), frame::Kind::Exception);
    };
    let Some(handler) = route.handler else { return (public_error(&accept, 404, "Not Found"), frame::Kind::Exception) };
    let mut route_params = Vec::new();
    for (i, k) in route.keys.iter().enumerate() {
        let raw = caps.get(i + 1).map_or("", |c| c.as_str());
        match percent_encoding::percent_decode_str(raw).decode_utf8() {
            Ok(v) => route_params.push((k.clone(), v.into_owned())),
            Err(_) => return fail(E::Server("URIError".into())),
        }
    }
    let mut ctx = ctx::Ctx::new(m.clone(), h("authorization"), uri.query().map(|s| s.to_string()), h("content-type").unwrap_or_default(), body.to_vec(), route_params);
    // ApplicationController's before_action (`Current.user = current_user`) looks the token up first
    if let Err(e) = ctx.doorkeeper_token(&mut conn).await {
        return fail(e);
    }
    match routes::run(handler, &mut ctx, &mut conn).await {
        Ok(o) => (json(o.status, &o.body), frame::Kind::Rendered),
        Err(e) => fail(e),
    }
}

#[tokio::main]
async fn main() {
    let url = std::env::var("DATABASE_URL").unwrap_or_else(|_| "postgres://postgres:postgres@127.0.0.1:5432/homeland".into());
    let opts = PgConnectOptions::from_str(&url).expect("DATABASE_URL").options([("timezone", "UTC")]);
    let db = loop {
        match PgPoolOptions::new().max_connections(8).acquire_timeout(Duration::from_secs(60)).connect_with(opts.clone()).await {
            Ok(p) => break p,
            Err(e) => {
                eprintln!("database not ready: {e}");
                tokio::time::sleep(Duration::from_millis(500)).await;
            }
        }
    };
    // the original builds its tables with `db:schema:load`; the port creates them when the database has none
    let have: Option<String> = sqlx_core::query_scalar::query_scalar("select to_regclass('public.users')::text").fetch_one(&db).await.expect("schema check");
    if have.is_none() {
        sqlx_core::raw_sql::raw_sql(db::SCHEMA).execute(&db).await.expect("create the tables");
    }
    let port = std::env::var("PORT").unwrap_or_else(|_| "3000".into());
    let listener = tokio::net::TcpListener::bind(format!("0.0.0.0:{port}")).await.expect("bind");
    println!("listening on {port}");
    let app = Router::new().fallback(dispatch).layer(DefaultBodyLimit::max(4 * 1024 * 1024)).with_state(AppState { db });
    axum::serve(listener, app).await.expect("serve");
}
