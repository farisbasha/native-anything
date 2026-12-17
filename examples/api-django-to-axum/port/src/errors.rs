//! What a handler answers. Django: the exception handlers of `config/urls.py` (the Ninja envelope) and, for everything
//! they do not catch, Django's own HTML pages (DEBUG off, no templates).

use axum::http::{header, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use serde_json::{json, Value};

pub const NOT_FOUND_PAGE: &str = "\n<!doctype html>\n<html lang=\"en\">\n<head>\n  <title>Not Found</title>\n</head>\n<body>\n  <h1>Not Found</h1><p>The requested resource was not found on this server.</p>\n</body>\n</html>\n";
pub const SERVER_ERROR_PAGE: &str = "\n<!doctype html>\n<html lang=\"en\">\n<head>\n  <title>Server Error (500)</title>\n</head>\n<body>\n  <h1>Server Error (500)</h1><p></p>\n</body>\n</html>\n";
const HTML: &str = "text/html; charset=utf-8";

/// A response raised from anywhere in a handler.
#[derive(Debug)]
pub enum Reply {
    /// a JSON body with Ninja's `application/json; charset=utf-8`
    Json(u16, Value),
    /// an HTML page or text with `text/html; charset=utf-8`, and extra headers
    Html(u16, String, Vec<(&'static str, String)>),
    /// `AuthorizationError`: 403 named after the URL (`_resource_from_path`), not after the call site
    Forbidden,
}

pub type R<T> = Result<T, Reply>;

pub fn errors(status: u16, field: &str, msg: &str) -> Reply {
    Reply::Json(status, json!({ "errors": { field: [msg] } }))
}
/// `ResourceNotFound(resource)`
pub fn not_found(resource: &str) -> Reply {
    errors(404, resource, "not found")
}
/// `HttpError(401)`
pub fn unauthorized() -> Reply {
    errors(401, "token", "is missing")
}
/// An unhandled exception: Django logs it and answers its HTML 500 page.
pub fn server_error() -> Reply {
    Reply::Html(500, SERVER_ERROR_PAGE.into(), vec![])
}

impl From<sqlx_core::Error> for Reply {
    fn from(e: sqlx_core::Error) -> Self {
        eprintln!("database error: {e}");
        server_error()
    }
}

pub fn json_response(status: u16, v: Value) -> Response {
    let mut r = (StatusCode::from_u16(status).unwrap_or(StatusCode::OK), v.to_string()).into_response();
    r.headers_mut().insert(header::CONTENT_TYPE, HeaderValue::from_static("application/json; charset=utf-8"));
    r
}

pub fn html_response(status: u16, body: String, headers: Vec<(&'static str, String)>) -> Response {
    let mut r = (StatusCode::from_u16(status).unwrap_or(StatusCode::OK), body).into_response();
    r.headers_mut().insert(header::CONTENT_TYPE, HeaderValue::from_static(HTML));
    for (k, v) in headers {
        if let Ok(v) = HeaderValue::from_str(&v) {
            r.headers_mut().insert(k, v);
        }
    }
    r
}

/// `HttpResponse(status=204)`: empty, `text/html; charset=utf-8`.
pub fn no_content() -> Response {
    html_response(204, String::new(), vec![])
}

/// `_resource_from_path` in `config/urls.py`
pub fn resource_from_path(path: &str) -> &'static str {
    if path.contains("/comments/") {
        "comment"
    } else if path.contains("/profiles/") {
        "profile"
    } else if path.contains("/articles/") {
        "article"
    } else {
        "resource"
    }
}

/// Marker for the outer layer, which knows the path a 403 is named after.
#[derive(Clone, Copy)]
pub struct ForbiddenMark;

impl IntoResponse for Reply {
    fn into_response(self) -> Response {
        match self {
            Reply::Json(s, v) => json_response(s, v),
            Reply::Html(s, b, h) => html_response(s, b, h),
            Reply::Forbidden => {
                let mut r = StatusCode::FORBIDDEN.into_response();
                r.extensions_mut().insert(ForbiddenMark);
                r
            }
        }
    }
}
