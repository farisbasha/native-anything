//! The answers of `app/Exceptions/Handler.php` and Laravel's exception handler in production
//! (`APP_DEBUG=false`, the client sends `Accept: application/json`). `response()->json()` is compact; the handler's
//! own JSON for HTTP exceptions (`prepareJsonResponse`) is pretty-printed with unescaped slashes.

use crate::php::{json_encode, json_encode_pretty};
use axum::body::Body;
use axum::http::{header, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use serde_json::{json, Map, Value};

pub fn raw(status: u16, content_type: &str, body: Vec<u8>) -> Response {
    let mut r = Response::new(Body::from(body));
    *r.status_mut() = StatusCode::from_u16(status).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR);
    r.headers_mut().insert(header::CONTENT_TYPE, HeaderValue::from_str(content_type).expect("content type"));
    r
}

/// `response()->json($data, $status)`.
pub fn json(status: u16, v: &Value) -> Response {
    raw(status, "application/json", json_encode(v))
}

/// The handler's JSON for an `HttpException`: `{"message": ...}`, pretty-printed.
pub fn http_exception(status: u16, message: &str) -> Response {
    raw(status, "application/json", json_encode_pretty(&json!({ "message": message })))
}

/// A handler's failure: the answer Laravel gives at that point.
pub struct Fail(pub Response);

impl IntoResponse for Fail {
    fn into_response(self) -> Response {
        self.0
    }
}

/// An unhandled exception (a database error, a failing listener): 500 `Server Error`.
pub fn server_error() -> Fail {
    Fail(http_exception(500, "Server Error"))
}

impl From<sqlx_core::error::Error> for Fail {
    fn from(e: sqlx_core::error::Error) -> Self {
        eprintln!("database error: {e}");
        server_error()
    }
}

pub type R<T> = Result<T, Fail>;

/// `ModelNotFoundException` through the app's renderable: compact JSON.
pub fn not_found<T>() -> R<T> {
    Err(Fail(json(404, &json!({ "message": "Resource not found." }))))
}

/// `AuthenticationException` for a JSON request.
pub fn unauthenticated() -> Fail {
    Fail(json(401, &json!({ "message": "Unauthenticated." })))
}

/// `AuthorizationException` becomes an `AccessDeniedHttpException`.
pub fn forbidden<T>() -> R<T> {
    Err(Fail(http_exception(403, "This action is unauthorized.")))
}

/// `ValidationException::invalidJson`: the first message, "(and N more errors)", then every message by attribute.
pub fn validation(errors: &[(String, Vec<String>)]) -> Fail {
    let all: Vec<&String> = errors.iter().flat_map(|(_, m)| m.iter()).collect();
    let first = all.first().map(|s| s.as_str()).unwrap_or("The given data was invalid.").to_string();
    let extra = all.len().saturating_sub(1);
    let message = match extra {
        0 => first,
        1 => format!("{first} (and 1 more error)"),
        n => format!("{first} (and {n} more errors)"),
    };
    let mut e = Map::new();
    for (k, m) in errors {
        e.insert(k.clone(), json!(m));
    }
    Fail(json(422, &json!({ "message": message, "errors": e })))
}
