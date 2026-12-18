//! POST /oauth/token: Doorkeeper (password, client credentials, refresh token grants) with the original's settings
//! (tokens last a day or by application level, refresh tokens, scope "all"), and Devise checking the password (bcrypt
//! with the pepper, lockable, confirmable, trackable).

use crate::config;
use crate::db::{self, now, Conn, B};
use crate::rails::{gi, gs, is_null, Row, R};
use base64::engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD};
use base64::Engine;
use serde_json::{json, Value};

const REALM: &str = "Homeland";
const INVALID_CLIENT: &str = "Client authentication failed due to unknown client, no client authentication included, or unsupported authentication method.";
const INVALID_GRANT: &str = "The provided authorization grant is invalid, expired, revoked, does not match the redirection URI used in the authorization request, or was issued to another client.";
const UNSUPPORTED: &str = "The authorization grant type is not supported by the authorization server.";

/// An answer of the endpoint: status, headers, JSON body.
pub struct Out {
    pub status: u16,
    pub headers: Vec<(&'static str, String)>,
    pub body: Value,
    /// TokensController `render`s the answer (`Vary: Accept`); an error raised before a grant strategy exists is
    /// written with `response_body =` instead.
    pub rendered: bool,
    /// the password grant ran `resource_owner_from_credentials` (`warden.logout`): the session cookie is written
    pub session_reset: bool,
}

/// Doorkeeper::OAuth::ErrorResponse: `Cache-Control: no-store` and `WWW-Authenticate` (headers.04).
fn error(status: u16, error: &str, description: &str) -> Out {
    Out {
        status,
        headers: vec![
            ("cache-control", "no-store".into()),
            ("www-authenticate", format!("Bearer realm=\"{REALM}\", error=\"{error}\", error_description=\"{description}\"")),
        ],
        body: json!({ "error": error, "error_description": description }),
        rendered: true,
        session_reset: false,
    }
}

/// `handle_token_exception`: no `render`, so no `Vary: Accept`.
fn raised(status: u16, e: &str, description: &str) -> Out {
    Out { rendered: false, ..error(status, e, description) }
}

fn random_token(n: usize) -> String {
    let mut b = vec![0u8; n];
    getrandom::fill(&mut b).expect("random");
    URL_SAFE_NO_PAD.encode(b)
}

/// `Doorkeeper::OAuth::Client.authenticate`: client_id and client_secret, or HTTP Basic.
async fn authenticate_client(c: &mut Conn, authorization: Option<&str>, params: &Row) -> R<Option<Row>> {
    let mut id = params.get("client_id").cloned();
    let mut secret = params.get("client_secret").cloned();
    if let Some(h) = authorization {
        if h.len() >= 6 && h[..6].eq_ignore_ascii_case("basic ") {
            let decoded = STANDARD.decode(h[6..].trim()).ok().map(|b| String::from_utf8_lossy(&b).into_owned()).unwrap_or_default();
            let (u, s) = decoded.split_once(':').unwrap_or((decoded.as_str(), ""));
            id = Some(Value::String(u.to_string()));
            secret = Some(Value::String(s.to_string()));
        }
    }
    let Some(Value::String(id)) = id.filter(|v| v.as_str().is_some_and(|s| !s.is_empty())) else { return Ok(None) };
    let Some(app) = db::one(c, "select * from oauth_applications where uid = $1", vec![db::s(&id)]).await? else { return Ok(None) };
    if app.get("confidential") == Some(&Value::Bool(true)) && secret.as_ref().and_then(|v| v.as_str()) != gs(&app, "secret").as_deref() {
        return Ok(None);
    }
    Ok(Some(app))
}

/// `custom_access_token_expires_in`: by application level.
fn expires_in(app: &Row) -> i64 {
    match gi(app, "level") {
        Some(1) => 7 * 86400,
        Some(2) => 14 * 86400,
        Some(3) => 30 * 86400,
        _ => 86400,
    }
}

/// `resource_owner_from_credentials` with Devise.
async fn authenticate_user(c: &mut Conn, params: &Row) -> R<Option<Row>> {
    let login = params.get("username").and_then(|v| v.as_str()).map(|s| s.trim().to_string()).unwrap_or_default();
    let password = params.get("password").and_then(|v| v.as_str()).unwrap_or("").to_string();
    if login.is_empty() || password.is_empty() {
        return Ok(None);
    }
    let Some(user) = db::one(c, "select * from users where (lower(login) = $1 or lower(email) = $1) and state != -1 order by id limit 1", vec![db::s(&login.to_lowercase())]).await? else {
        return Ok(None);
    };
    let hash = gs(&user, "encrypted_password").unwrap_or_default();
    let ok = bcrypt::verify(format!("{password}{}", config::DEVISE_PEPPER), &hash).unwrap_or(false);
    let id = gi(&user, "id");
    if !ok {
        let attempts = gi(&user, "failed_attempts").unwrap_or(0) + 1;
        if attempts >= config::MAXIMUM_ATTEMPTS {
            let t = now();
            db::q(c, "update users set failed_attempts = $1, locked_at = $2, unlock_token = $3, updated_at = $2 where id = $4", vec![db::i(attempts), B::T(t), db::s(&random_token(16)), B::I(id)]).await?;
        } else {
            db::q(c, "update users set failed_attempts = $1, updated_at = $2 where id = $3", vec![db::i(attempts), B::T(now()), B::I(id)]).await?;
        }
        return Ok(None);
    }
    if !is_null(&user, "locked_at") || is_null(&user, "confirmed_at") {
        return Ok(None);
    }
    let t = now();
    db::q(c, "update users set failed_attempts = 0, sign_in_count = coalesce(sign_in_count, 0) + 1, last_sign_in_at = coalesce(current_sign_in_at, $1), current_sign_in_at = $1, updated_at = $1 where id = $2", vec![B::T(t), B::I(id)]).await?;
    Ok(Some(user))
}

pub async fn token(c: &mut Conn, authorization: Option<&str>, params: &Row) -> R<Out> {
    let grant = params.get("grant_type").cloned().unwrap_or(Value::Null);
    let grant_s = match &grant {
        Value::Null => String::new(),
        Value::String(s) => s.clone(),
        other => other.to_string(),
    };
    if grant_s.is_empty() {
        return Ok(raised(400, "invalid_request", "Missing required parameter: grant_type."));
    }
    if !["password", "client_credentials", "refresh_token", "authorization_code"].contains(&grant_s.as_str()) {
        return Ok(raised(400, "unsupported_grant_type", UNSUPPORTED));
    }
    let out = granted(c, authorization, params, &grant_s).await?;
    // Doorkeeper builds the password request (and runs Devise, after `warden.logout`) before anything else answers
    Ok(Out { session_reset: grant_s == "password", ..out })
}

async fn granted(c: &mut Conn, authorization: Option<&str>, params: &Row, grant_s: &str) -> R<Out> {
    // Doorkeeper builds the password request (and runs Devise) before it validates the client.
    let user = if grant_s == "password" { authenticate_user(c, params).await? } else { None };
    let Some(app) = authenticate_client(c, authorization, params).await? else { return Ok(error(401, "invalid_client", INVALID_CLIENT)) };
    let t = now();
    let mut owner: Option<i64> = None;
    let mut refresh: Option<String> = None;
    match grant_s {
        "password" => {
            let Some(u) = user else { return Ok(error(400, "invalid_grant", INVALID_GRANT)) };
            owner = gi(&u, "id");
            refresh = Some(random_token(32));
        }
        "refresh_token" => {
            let rt = params.get("refresh_token").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let old = if rt.is_empty() { None } else { db::one(c, "select * from oauth_access_tokens where refresh_token = $1", vec![db::s(&rt)]).await? };
            let Some(old) = old.filter(|o| is_null(o, "revoked_at") && gi(o, "application_id") == gi(&app, "id")) else {
                return Ok(error(400, "invalid_grant", INVALID_GRANT));
            };
            db::q(c, "update oauth_access_tokens set revoked_at = $1 where id = $2", vec![B::T(t), B::I(gi(&old, "id"))]).await?;
            owner = gi(&old, "resource_owner_id");
            refresh = Some(random_token(32));
        }
        "authorization_code" => return Ok(error(400, "invalid_grant", INVALID_GRANT)),
        _ => {}
    }
    let tok = random_token(32);
    let ttl = expires_in(&app);
    db::q(c, "insert into oauth_access_tokens (resource_owner_id, application_id, token, refresh_token, expires_in, created_at, scopes) values ($1,$2,$3,$4,$5,$6,$7)",
        vec![B::I(owner), B::I(gi(&app, "id")), db::s(&tok), B::S(refresh.clone()), db::i(ttl), B::T(t), db::s("all")]).await?;
    let mut body = serde_json::Map::new();
    body.insert("access_token".into(), json!(tok));
    body.insert("token_type".into(), json!("Bearer"));
    body.insert("expires_in".into(), json!(ttl));
    if let Some(r) = refresh {
        body.insert("refresh_token".into(), json!(r));
    }
    body.insert("scope".into(), json!("all"));
    body.insert("created_at".into(), json!(t.and_utc().timestamp()));
    Ok(Out {
        status: 200,
        headers: vec![("pragma", "no-cache".into()), ("cache-control", "no-store".into())],
        body: Value::Object(body),
        rendered: true,
        session_reset: false,
    })
}
