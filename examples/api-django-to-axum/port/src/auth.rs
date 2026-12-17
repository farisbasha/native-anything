//! Passwords (Django's PBKDF2 hasher), jwt-ninja tokens and sessions, and `TokenAuth`.

use crate::db::{one, User};
use crate::errors::{server_error, unauthorized, R};
use axum::http::HeaderMap;
use base64::engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD};
use base64::Engine;
use hmac::{Hmac, Mac};
use serde_json::{json, Value};
use sha2::Sha256;
use sqlx_postgres::PgPool;

const ALPHABET: &[u8] = b"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

fn env_num(k: &str, d: i64) -> i64 {
    std::env::var(k).ok().and_then(|v| v.parse().ok()).unwrap_or(d)
}

fn random_bytes(n: usize) -> Vec<u8> {
    let mut b = vec![0u8; n];
    getrandom::fill(&mut b).expect("system random");
    b
}

/// Django `make_password`: `pbkdf2_sha256$<iterations>$<22 character salt>$<base64 sha256>` (Django 5.2: 1,000,000).
pub fn make_password(password: &str) -> String {
    let iterations = env_num("PBKDF2_ITERATIONS", 1_000_000) as u32;
    let salt: String = random_bytes(22).iter().map(|b| ALPHABET[(*b as usize) % ALPHABET.len()] as char).collect();
    let mut out = [0u8; 32];
    pbkdf2::pbkdf2_hmac::<Sha256>(password.as_bytes(), salt.as_bytes(), iterations, &mut out);
    format!("pbkdf2_sha256${iterations}${salt}${}", STANDARD.encode(out))
}

/// Django `check_password`: the iteration count comes from the stored hash; anything unknown never matches.
pub fn check_password(password: &str, encoded: &str) -> bool {
    let parts: Vec<&str> = encoded.split('$').collect();
    if parts.len() != 4 || parts[0] != "pbkdf2_sha256" || parts[1].is_empty() || !parts[1].bytes().all(|b| b.is_ascii_digit()) {
        return false;
    }
    let Ok(iterations) = parts[1].parse::<u32>() else { return false };
    if iterations == 0 {
        return false;
    }
    let Ok(expected) = STANDARD.decode(parts[3]) else { return false };
    let mut out = vec![0u8; expected.len().max(1)];
    pbkdf2::pbkdf2_hmac::<Sha256>(password.as_bytes(), parts[2].as_bytes(), iterations, &mut out);
    out.len() == expected.len() && out.iter().zip(&expected).fold(0u8, |a, (x, y)| a | (x ^ y)) == 0
}

fn secret() -> Vec<u8> {
    std::env::var("JWT_SECRET").unwrap_or_default().into_bytes()
}

fn sign(input: &str) -> String {
    let mut m = <Hmac<Sha256>>::new_from_slice(&secret()).expect("any key length");
    m.update(input.as_bytes());
    URL_SAFE_NO_PAD.encode(m.finalize().into_bytes())
}

/// `create_jwt_token`: a `jwt_ninja_session` row per token, then the PyJWT access token (HS256).
pub async fn create_token(db: &PgPool, user_id: i64) -> R<String> {
    let session_id = URL_SAFE_NO_PAD.encode(random_bytes(32));
    let session_seconds = env_num("JWT_SESSION_EXPIRE_SECONDS", 365 * 3600);
    sqlx_core::query::query(
        "insert into jwt_ninja_session (id, created_at, updated_at, expired_at, ip_address, data, user_id, user_agent)
         values ($1, now(), now(), now() + make_interval(secs => $2), '127.0.0.1', '{}', $3, '')",
    )
    .bind(&session_id)
    .bind(session_seconds as f64)
    .bind(user_id)
    .execute(db)
    .await?;
    let exp = chrono::Utc::now().timestamp() + env_num("JWT_ACCESS_TOKEN_EXPIRE_SECONDS", 300);
    let h = URL_SAFE_NO_PAD.encode(br#"{"alg":"HS256","typ":"JWT"}"#);
    let p = URL_SAFE_NO_PAD.encode(json!({ "type": "access", "exp": exp, "user_id": user_id, "session_id": session_id }).to_string());
    let input = format!("{h}.{p}");
    let s = sign(&input);
    Ok(format!("{input}.{s}"))
}

/// PyJWT `decode(..., algorithms=["HS256"], options={"require": ["exp"]})` and jwt-ninja's `JWTPayload`.
/// `None` is jwt-ninja's `APIError` (bad token, expired, wrong shape).
fn decode(token: &str) -> Option<(i64, String)> {
    let parts: Vec<&str> = token.split('.').collect();
    if parts.len() != 3 {
        return None;
    }
    let header: Value = serde_json::from_slice(&URL_SAFE_NO_PAD.decode(parts[0]).ok()?).ok()?;
    if header.get("alg")?.as_str()? != "HS256" {
        return None;
    }
    let expected = sign(&format!("{}.{}", parts[0], parts[1]));
    if expected.len() != parts[2].len() || expected.bytes().zip(parts[2].bytes()).fold(0u8, |a, (x, y)| a | (x ^ y)) != 0 {
        return None;
    }
    let claims: Value = serde_json::from_slice(&URL_SAFE_NO_PAD.decode(parts[1]).ok()?).ok()?;
    let exp = claims.get("exp")?.as_i64()?;
    if exp <= chrono::Utc::now().timestamp() {
        return None;
    }
    if let Some(nbf) = claims.get("nbf") {
        if nbf.as_f64()? > chrono::Utc::now().timestamp() as f64 {
            return None;
        }
    }
    let kind = claims.get("type")?.as_str()?;
    if kind != "access" && kind != "refresh" {
        return None;
    }
    Some((claims.get("user_id")?.as_i64()?, claims.get("session_id")?.as_str()?.to_string()))
}

async fn authenticate_token(db: &PgPool, token: &str) -> R<Option<User>> {
    let Some((user_id, session_id)) = decode(token) else { return Ok(None) };
    let Some(session) = one(db, "select (expired_at is not null and expired_at < now()) as expired from jwt_ninja_session where id = $1", &[Value::from(session_id)]).await? else {
        return Ok(None);
    };
    if session.get_bool("expired") {
        return Ok(None);
    }
    let Some(row) = one(db, "select * from accounts_user where id = $1 and is_active", &[Value::from(user_id)]).await? else {
        return Ok(None);
    };
    Ok(Some(User::from(&row)))
}

/// `TokenAuth.__call__`: `Token <t>` or `Bearer <t>` (case-sensitive), nothing else. `required`: no usable header is
/// the 401, a bad token an unhandled error (HTML 500). Optional: any failure means anonymous.
pub async fn token_auth(db: &PgPool, headers: &HeaderMap, required: bool) -> R<Option<User>> {
    let h = headers.get("authorization").map(|v| String::from_utf8_lossy(v.as_bytes()).into_owned());
    let token = h.as_deref().and_then(|h| h.strip_prefix("Token ").or_else(|| h.strip_prefix("Bearer "))).filter(|_| h.as_deref().is_some_and(|x| !x.is_empty()));
    let Some(token) = token else {
        return if required { Err(unauthorized()) } else { Ok(None) };
    };
    match authenticate_token(db, token).await? {
        Some(u) => Ok(Some(u)),
        None if required => Err(server_error()),
        None => Ok(None),
    }
}
