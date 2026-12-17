//! Access tokens as flask-jwt-extended 3.24 issues and checks them with PyJWT 1.7.1: HS256, the user id in the
//! `identity` claim, the header `Authorization: Token <jwt>` (`JWT_HEADER_TYPE = 'Token'`), 15 minutes of life.
//! The checks run in the libraries' order and fail with their texts (`flask_jwt_extended/view_decorators.py`,
//! `tokens.py`, `jwt/api_jws.py`, `jwt/api_jwt.py`), because the texts are the answer: `{"msg": ...}`.

use crate::errors::{jwt_msg, page, Fail};
use crate::py::{a2b_base64_urlsafe, decode_utf8, int_value, split_ws, IntErr, PyInt};
use axum::http::HeaderMap;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use hmac::{Hmac, Mac};
use regex::Regex;
use serde_json::{json, Map, Value};
use sha2::Sha256;
use std::sync::LazyLock;

const ACCESS_TTL: i64 = 15 * 60;

fn secret() -> String {
    std::env::var("CONDUIT_SECRET").unwrap_or_else(|_| "secret-key".into())
}

fn sign(input: &[u8]) -> Vec<u8> {
    let mut mac = Hmac::<Sha256>::new_from_slice(secret().as_bytes()).expect("hmac key");
    mac.update(input);
    mac.finalize().into_bytes().to_vec()
}

fn now() -> i64 {
    chrono::Utc::now().timestamp()
}

/// `create_access_token(identity=user, fresh=...)`.
pub fn create_access_token(user_id: i64, fresh: bool) -> String {
    let t = now();
    let header = r#"{"typ":"JWT","alg":"HS256"}"#;
    let payload = json!({
        "iat": t, "nbf": t, "jti": uuid::Uuid::new_v4().to_string(), "exp": t + ACCESS_TTL,
        "identity": user_id, "fresh": fresh, "type": "access",
    });
    let input = format!("{}.{}", URL_SAFE_NO_PAD.encode(header), URL_SAFE_NO_PAD.encode(payload.to_string()));
    let sig = URL_SAFE_NO_PAD.encode(sign(input.as_bytes()));
    format!("{input}.{sig}")
}

/// Why the token was not accepted, as flask-jwt-extended answers it.
pub enum JwtErr {
    /// `NoAuthorizationError`: 401; `jwt_optional` treats it as no token.
    Missing,
    /// `InvalidHeaderError`: 422; `jwt_optional` treats it as no token.
    BadHeader,
    /// Any other `InvalidTokenError` or `JWTDecodeError`: 422 with the text.
    Invalid(String),
    /// `ExpiredSignatureError`: 401 `Token has expired`.
    Expired,
    /// A Python exception inside the libraries (an `IndexError`, a `TypeError`): Werkzeug's 500 page.
    Crash,
}

impl JwtErr {
    pub fn response(self) -> Fail {
        Fail(match self {
            JwtErr::Missing => jwt_msg(401, "Missing Authorization Header"),
            JwtErr::BadHeader => jwt_msg(422, "Bad Authorization header. Expected value 'Token <JWT>'"),
            JwtErr::Invalid(m) => jwt_msg(422, &m),
            JwtErr::Expired => jwt_msg(401, "Token has expired"),
            JwtErr::Crash => page(500),
        })
    }
}

/// Werkzeug decodes header bytes as latin-1.
fn latin1(b: &[u8]) -> String {
    b.iter().map(|&c| c as char).collect()
}

static COMMA: LazyLock<Regex> = LazyLock::new(|| Regex::new(r",\s*").expect("comma regex"));

/// `_decode_jwt_from_headers`: comma-separated fields, the first whose first word is `Token`, exactly two words.
fn token_from_headers(headers: &HeaderMap) -> Result<String, JwtErr> {
    let h = headers.get("authorization").map(|v| latin1(v.as_bytes())).unwrap_or_default();
    if h.is_empty() {
        return Err(JwtErr::Missing);
    }
    let mut chosen: Option<String> = None;
    for field in COMMA.split(&h) {
        let words = split_ws(field);
        let Some(first) = words.first() else { return Err(JwtErr::Crash) }; // `s.split()[0]` on a blank field
        if *first == "Token" && chosen.is_none() {
            chosen = Some(field.to_string());
        }
    }
    let Some(field) = chosen else { return Err(JwtErr::BadHeader) };
    let words = split_ws(&field);
    if words.len() != 2 {
        return Err(JwtErr::BadHeader);
    }
    Ok(words[1].to_string())
}

/// Python's `json.loads` error for the start of a document that is not JSON. Only the first position is computed
/// the way Python does; a header that is JSON-like but broken further on is not covered.
fn py_json_error(s: &str) -> String {
    let first = s.chars().position(|c| !matches!(c, ' ' | '\t' | '\n' | '\r')).unwrap_or(s.chars().count());
    format!("Expecting value: line 1 column {} (char {first})", first + 1)
}

fn parse_json_object(bytes: &[u8], what: &str) -> Result<Map<String, Value>, JwtErr> {
    let text = decode_utf8(bytes).map_err(|e| JwtErr::Invalid(format!("Invalid {what} string: {e}")))?;
    match serde_json::from_str::<Value>(&text) {
        Ok(Value::Object(m)) => Ok(m),
        Ok(_) => Err(JwtErr::Invalid(format!("Invalid {what} string: must be a json object"))),
        Err(_) => Err(JwtErr::Invalid(format!("Invalid {what} string: {}", py_json_error(&text)))),
    }
}

/// `PyJWS._load`: segments, then base64 and JSON of the header, then the payload and signature padding.
fn load(token: &str) -> Result<(Map<String, Value>, Vec<u8>, Vec<u8>, Vec<u8>), JwtErr> {
    let b = token.as_bytes();
    let Some(last) = b.iter().rposition(|&c| c == b'.') else { return Err(JwtErr::Invalid("Not enough segments".into())) };
    let (signing_input, crypto) = (&b[..last], &b[last + 1..]);
    let Some(first) = signing_input.iter().position(|&c| c == b'.') else {
        return Err(JwtErr::Invalid("Not enough segments".into()));
    };
    let (header_seg, payload_seg) = (&signing_input[..first], &signing_input[first + 1..]);
    let padded = |s: &[u8]| {
        let mut v = s.to_vec();
        let rem = v.len() % 4;
        if rem > 0 {
            v.extend(std::iter::repeat_n(b'=', 4 - rem));
        }
        a2b_base64_urlsafe(&v)
    };
    let header_data = padded(header_seg).ok_or_else(|| JwtErr::Invalid("Invalid header padding".into()))?;
    let header = parse_json_object(&header_data, "header")?;
    let payload = padded(payload_seg).ok_or_else(|| JwtErr::Invalid("Invalid payload padding".into()))?;
    let signature = padded(crypto).ok_or_else(|| JwtErr::Invalid("Invalid crypto padding".into()))?;
    Ok((header, payload, signing_input.to_vec(), signature))
}

/// `int(payload[claim])`: a `ValueError` is the library's message, anything else an unhandled exception.
fn claim_int(v: &Value, message: &str) -> Result<Option<i64>, JwtErr> {
    match int_value(v) {
        Ok(PyInt::Small(i)) => Ok(Some(i)),
        Ok(PyInt::Big) => Ok(None),
        Err(IntErr::Value) => Err(JwtErr::Invalid(message.into())),
        Err(_) => Err(JwtErr::Crash),
    }
}

/// `decode_token`: an unverified decode first (its errors win), then the verified one and the claim checks.
fn decode(token: &str) -> Result<Map<String, Value>, JwtErr> {
    let (_, payload, _, _) = load(token)?;
    parse_json_object(&payload, "payload")?;
    let (header, payload, signing_input, signature) = load(token)?;
    if header.get("alg") != Some(&Value::String("HS256".into())) {
        return Err(JwtErr::Invalid("The specified alg value is not allowed".into()));
    }
    let expected = sign(&signing_input);
    if expected.len() != signature.len() || expected.iter().zip(&signature).fold(0u8, |a, (x, y)| a | (x ^ y)) != 0 {
        return Err(JwtErr::Invalid("Signature verification failed".into()));
    }
    let data = parse_json_object(&payload, "payload")?;
    let t = now();
    if let Some(v) = data.get("iat") {
        claim_int(v, "Issued At claim (iat) must be an integer.")?;
    }
    if let Some(v) = data.get("nbf") {
        match claim_int(v, "Not Before claim (nbf) must be an integer.")? {
            Some(nbf) if nbf > t => return Err(JwtErr::Invalid("The token is not yet valid (nbf)".into())),
            None if !matches!(v, Value::Number(n) if n.as_f64().is_some_and(|f| f < 0.0)) => {
                return Err(JwtErr::Invalid("The token is not yet valid (nbf)".into()))
            }
            _ => {}
        }
    }
    if let Some(v) = data.get("exp") {
        match claim_int(v, "Expiration Time claim (exp) must be an integer.")? {
            Some(exp) if exp < t => return Err(JwtErr::Expired),
            None if matches!(v, Value::Number(n) if n.as_f64().is_some_and(|f| f < 0.0)) => return Err(JwtErr::Expired),
            _ => {}
        }
    }
    if data.contains_key("aud") {
        return Err(JwtErr::Invalid("Invalid audience".into()));
    }
    if !data.contains_key("identity") {
        return Err(JwtErr::Invalid("Missing claim: identity".into()));
    }
    let kind = data.get("type").cloned().unwrap_or(Value::String("access".into()));
    if kind != json!("refresh") && kind != json!("access") {
        return Err(JwtErr::Invalid("Missing or invalid claim: type".into()));
    }
    if kind != json!("access") {
        return Err(JwtErr::Invalid("Only access tokens are allowed".into()));
    }
    Ok(data)
}

/// The identity claim of a valid access token in the request.
pub fn identity(headers: &HeaderMap) -> Result<Value, JwtErr> {
    let token = token_from_headers(headers)?;
    Ok(decode(&token)?.get("identity").cloned().unwrap_or(Value::Null))
}

/// `SurrogatePK.get_by_id`: a digit string or a number finds a row; anything else finds nothing.
pub fn identity_to_id(identity: &Value) -> Option<i64> {
    match identity {
        Value::String(s) if !s.is_empty() && s.chars().all(|c| c.is_ascii_digit()) => s.parse().ok(),
        Value::Number(_) | Value::Bool(_) => match int_value(identity) {
            Ok(PyInt::Small(i)) => Some(i),
            _ => None,
        },
        _ => None,
    }
}

/// `str(identity)` for "Error loading the user {}".
pub fn identity_text(identity: &Value) -> String {
    match identity {
        Value::String(s) => s.clone(),
        Value::Null => "None".into(),
        Value::Bool(b) => if *b { "True".into() } else { "False".into() },
        other => other.to_string(),
    }
}

pub fn user_load_error(identity: &Value) -> Fail {
    Fail(jwt_msg(401, &format!("Error loading the user {}", identity_text(identity))))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn malformed_token_text() {
        match decode("abc.def.ghi") {
            Err(JwtErr::Invalid(m)) => assert_eq!(m, "Invalid header string: 'utf-8' codec can't decode byte 0xb7 in position 1: invalid start byte"),
            _ => panic!("expected the PyJWT text"),
        }
        assert!(matches!(decode("abc"), Err(JwtErr::Invalid(m)) if m == "Not enough segments"));
    }

    #[test]
    fn round_trip() {
        let t = create_access_token(7, true);
        let d = decode(&t).ok().expect("valid");
        assert_eq!(d.get("identity"), Some(&json!(7)));
    }
}
