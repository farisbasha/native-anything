//! `jsonwebtoken` 9 (sign with HS256, verify with the HS* algorithms), rebuilt so a bad token fails with the same
//! message, in the same order of checks: the original answers a bad token with a 500 carrying that message.

use crate::js::truthy;
use crate::v8json;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use hmac::{Hmac, Mac};
use serde_json::{Map, Value};
use sha2::{Sha256, Sha384, Sha512};

fn secret() -> String {
    std::env::var("JWT_KEY").unwrap_or_default()
}

fn now_secs() -> i64 {
    chrono::Utc::now().timestamp()
}

fn hmac_b64(alg: &str, key: &[u8], input: &[u8]) -> String {
    macro_rules! mac {
        ($h:ty) => {{
            let mut m = <Hmac<$h>>::new_from_slice(key).expect("hmac takes any key length");
            m.update(input);
            URL_SAFE_NO_PAD.encode(m.finalize().into_bytes())
        }};
    }
    match alg {
        "HS384" => mac!(Sha384),
        "HS512" => mac!(Sha512),
        _ => mac!(Sha256),
    }
}

/// `jwt.sign({ username, email }, key)`: header `{"alg":"HS256","typ":"JWT"}`, `iat` added last, undefined dropped.
pub fn sign(username: Option<&Value>, email: Option<&Value>) -> String {
    let mut p = Map::new();
    if let Some(u) = username {
        p.insert("username".into(), u.clone());
    }
    if let Some(e) = email {
        p.insert("email".into(), e.clone());
    }
    p.insert("iat".into(), Value::from(now_secs()));
    let h = URL_SAFE_NO_PAD.encode(br#"{"alg":"HS256","typ":"JWT"}"#);
    let b = URL_SAFE_NO_PAD.encode(Value::Object(p).to_string());
    let input = format!("{h}.{b}");
    let sig = hmac_b64("HS256", secret().as_bytes(), input.as_bytes());
    format!("{input}.{sig}")
}

/// Buffer.from(s, "base64").toString(): lenient, stops at the first character that is not base64.
fn b64_lenient(s: &str) -> String {
    let mut bits = 0u32;
    let mut n = 0;
    let mut out = Vec::new();
    for c in s.bytes() {
        let v = match c {
            b'A'..=b'Z' => c - b'A',
            b'a'..=b'z' => c - b'a' + 26,
            b'0'..=b'9' => c - b'0' + 52,
            b'+' | b'-' => 62,
            b'/' | b'_' => 63,
            _ => break,
        } as u32;
        bits = (bits << 6) | v;
        n += 6;
        if n >= 8 {
            n -= 8;
            out.push((bits >> n) as u8);
            bits &= (1 << n) - 1;
        }
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn b64url_char(c: u8) -> bool {
    c.is_ascii_alphanumeric() || c == b'-' || c == b'_'
}

/// `jwt.verify(token, key)`: the decoded payload, or the message the library throws.
pub fn verify(token: &str) -> Result<Value, String> {
    let parts: Vec<&str> = token.split('.').collect();
    if parts.len() != 3 {
        return Err("jwt malformed".into());
    }
    // jws.decode: /^[a-zA-Z0-9\-_]+?\.[a-zA-Z0-9\-_]+?\.([a-zA-Z0-9\-_]+)?$/
    let valid = !parts[0].is_empty()
        && !parts[1].is_empty()
        && parts.iter().all(|p| p.bytes().all(b64url_char));
    if !valid {
        return Err("invalid token".into());
    }
    let header = v8json::parse(&b64_lenient(parts[0])).ok();
    if !truthy(header.as_ref()) {
        return Err("invalid token".into());
    }
    let header = header.unwrap();
    let raw_payload = b64_lenient(parts[1]);
    let payload = if header.get("typ").and_then(Value::as_str) == Some("JWT") {
        // jws parses the payload itself and lets JSON.parse's error escape
        v8json::parse(&raw_payload)?
    } else {
        match v8json::parse(&raw_payload) {
            Ok(v @ Value::Object(_)) | Ok(v @ Value::Array(_)) => v,
            _ => Value::String(raw_payload),
        }
    };
    if parts[2].trim().is_empty() {
        return Err("jwt signature is required".into());
    }
    let alg = header.get("alg").and_then(Value::as_str).unwrap_or("");
    if !matches!(alg, "HS256" | "HS384" | "HS512") {
        return Err("invalid algorithm".into());
    }
    let input = format!("{}.{}", parts[0], parts[1]);
    if hmac_b64(alg, secret().as_bytes(), input.as_bytes()) != parts[2] {
        return Err("invalid signature".into());
    }
    if payload.is_null() {
        return Err("Cannot read properties of null (reading 'nbf')".into());
    }
    let now = now_secs() as f64;
    if let Some(nbf) = payload.get("nbf") {
        let Some(nbf) = nbf.as_f64() else { return Err("invalid nbf value".into()) };
        if nbf > now {
            return Err("jwt not active".into());
        }
    }
    if let Some(exp) = payload.get("exp") {
        let Some(exp) = exp.as_f64() else { return Err("invalid exp value".into()) };
        if now >= exp {
            return Err("jwt expired".into());
        }
    }
    Ok(payload)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn round_trip_and_errors() {
        std::env::set_var("JWT_KEY", "k");
        let t = sign(Some(&Value::from("ann")), Some(&Value::from("a@b.c")));
        assert_eq!(verify(&t).unwrap()["email"], "a@b.c");
        assert_eq!(verify("abc.def.ghi").unwrap_err(), "invalid token");
        assert_eq!(verify("UNSET_token").unwrap_err(), "jwt malformed");
        let mut bad = t.clone();
        bad.push('x');
        assert_eq!(verify(&bad).unwrap_err(), "invalid signature");
    }
}
