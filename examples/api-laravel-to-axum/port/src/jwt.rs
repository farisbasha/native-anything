//! The original's hand-written token (`app/Jwt/*`, `app/Auth/JwtGuard.php`): `base64(header).base64(payload).
//! base64(hex(hmac-sha256))` with standard, padded base64, signed with the raw `APP_KEY` string. The validator
//! re-encodes the decoded header and claims to sign them, checks `alg` and `typ`, a non-zero `exp` not in the past, and
//! that the subject exists. `Generator::token` sets `iat` after `addSeconds` mutated `$now`, so `iat` equals `exp`.

use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use hmac::{Hmac, Mac};
use serde_json::{json, Map, Value};
use sha2::Sha256;

pub fn secret() -> String {
    std::env::var("JWT_SECRET").unwrap_or_default()
}

fn expiration() -> i64 {
    std::env::var("JWT_EXPIRATION").ok().and_then(|v| v.parse().ok()).unwrap_or(3600)
}

fn hmac_hex(data: &str) -> String {
    let mut mac = Hmac::<Sha256>::new_from_slice(secret().as_bytes()).expect("hmac key");
    mac.update(data.as_bytes());
    hex::encode(mac.finalize().into_bytes())
}

fn encode_data(header: &Value, claims: &Value) -> String {
    let h = String::from_utf8(crate::php::json_encode(header)).expect("utf8");
    let c = String::from_utf8(crate::php::json_encode(claims)).expect("utf8");
    format!("{}.{}", STANDARD.encode(h), STANDARD.encode(c))
}

/// `Jwt\Generator::token($user)`.
pub fn issue(user_id: i64) -> String {
    let exp = chrono::Utc::now().timestamp() + expiration();
    let header = json!({ "alg": "HS256", "typ": "JWT" });
    let claims = json!({ "sub": user_id, "iat": exp, "exp": exp });
    let data = encode_data(&header, &claims);
    format!("{data}.{}", STANDARD.encode(hmac_hex(&data)))
}

/// PHP's `base64_decode($part, true)`: only the alphabet and padding, padding only at the end.
fn b64_strict(s: &str) -> Option<Vec<u8>> {
    let trimmed = s.trim_end_matches('=');
    if s.len() - trimmed.len() > 2 || !trimmed.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'+' || c == b'/') {
        return None;
    }
    if trimmed.len() % 4 == 1 {
        return None;
    }
    base64::engine::general_purpose::STANDARD_NO_PAD.decode(trimmed).ok()
}

/// `Jwt\Parser::parse` then `Jwt\Validator::validate`, up to the subject; the caller checks that it exists.
pub fn subject(token: &str) -> Option<Value> {
    let parts: Vec<&str> = token.split('.').collect();
    if parts.len() != 3 {
        return None;
    }
    let decoded: Vec<Vec<u8>> = parts.iter().map(|p| b64_strict(p)).collect::<Option<_>>()?;
    let header: Value = serde_json::from_slice(&decoded[0]).ok()?;
    let claims: Value = serde_json::from_slice(&decoded[1]).ok()?;
    let signature = String::from_utf8(decoded[2].clone()).ok()?;
    let header_map = header.as_object().cloned().unwrap_or_else(Map::new);
    let claims_map = claims.as_object().cloned().unwrap_or_else(Map::new);
    let expected = hmac_hex(&encode_data(&Value::Object(header_map.clone()), &Value::Object(claims_map.clone())));
    if expected != signature {
        return None;
    }
    if header_map.get("alg") != Some(&json!("HS256")) || header_map.get("typ") != Some(&json!("JWT")) {
        return None;
    }
    let exp = claims_map.get("exp").map(crate::php::to_int).unwrap_or(0);
    if exp == 0 || exp < chrono::Utc::now().timestamp() {
        return None;
    }
    claims_map.get("sub").cloned()
}
