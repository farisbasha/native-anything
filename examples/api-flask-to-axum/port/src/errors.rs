//! The answers of the original that are not a model dump: Werkzeug's HTML error pages (nothing in the original handles
//! 400, 404, 405, 422 or 500), the project's own `InvalidUsage` envelope `{"errors": {"body": [...]}}`, and
//! flask-jwt-extended's `{"msg": ...}`. JSON is written as Flask 2.0's `jsonify` writes it: sorted keys, compact
//! separators, non-ASCII escaped, a trailing newline, `application/json` without a charset.

use axum::body::Body;
use axum::http::{header, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use serde::Serialize;
use serde_json::{json, Value};
use std::io;

const PAGES: &[(u16, &str, &str)] = &[
    (400, "Bad Request", "The browser (or proxy) sent a request that this server could not understand."),
    (404, "Not Found", "The requested URL was not found on the server. If you entered the URL manually please check your spelling and try again."),
    (405, "Method Not Allowed", "The method is not allowed for the requested URL."),
    (422, "Unprocessable Entity", "The request was well-formed but was unable to be followed due to semantic errors."),
    (500, "Internal Server Error", "The server encountered an internal error and was unable to complete your request. Either the server is overloaded or there is an error in the application."),
];

const HTML: &str = "text/html; charset=utf-8";

/// A Werkzeug `HTTPException` page.
pub fn page(status: u16) -> Response {
    let (_, name, text) = PAGES.iter().find(|p| p.0 == status).copied().unwrap_or(PAGES[4]);
    let body = format!(
        "<!DOCTYPE HTML PUBLIC \"-//W3C//DTD HTML 3.2 Final//EN\">\n<title>{status} {name}</title>\n<h1>{name}</h1>\n<p>{text}</p>\n"
    );
    raw(status, HTML, body.into_bytes())
}

/// `return '', 200` of the delete views.
pub fn empty_200() -> Response {
    raw(200, HTML, Vec::new())
}

pub fn raw(status: u16, content_type: &str, body: Vec<u8>) -> Response {
    let mut r = Response::new(Body::from(body));
    *r.status_mut() = StatusCode::from_u16(status).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR);
    r.headers_mut().insert(header::CONTENT_TYPE, HeaderValue::from_str(content_type).expect("content type"));
    r
}

/// Python's `json.dumps(..., ensure_ascii=True)`: every non-ASCII character as `\uXXXX` (surrogate pairs above the BMP).
struct AsciiFormatter;

impl serde_json::ser::Formatter for AsciiFormatter {
    fn write_string_fragment<W: ?Sized + io::Write>(&mut self, w: &mut W, fragment: &str) -> io::Result<()> {
        for c in fragment.chars() {
            if c.is_ascii() {
                w.write_all(&[c as u8])?;
            } else {
                let mut buf = [0u16; 2];
                for u in c.encode_utf16(&mut buf) {
                    write!(w, "\\u{u:04x}")?;
                }
            }
        }
        Ok(())
    }
}

/// `jsonify(value)`: serde_json's map is ordered by key, which is Python's `sort_keys=True` for these keys.
pub fn json_response(status: u16, value: &Value) -> Response {
    let mut out = Vec::new();
    let mut ser = serde_json::Serializer::with_formatter(&mut out, AsciiFormatter);
    value.serialize(&mut ser).expect("serialize");
    out.push(b'\n');
    raw(status, "application/json", out)
}

/// The project's `InvalidUsage` errors.
pub fn usage(status: u16, message: &str) -> Response {
    json_response(status, &json!({ "errors": { "body": [message] } }))
}

pub fn jwt_msg(status: u16, msg: &str) -> Response {
    json_response(status, &json!({ "msg": msg }))
}

/// A handler's failure: the answer the original gives at that point. A database error is an unhandled exception, so
/// Werkzeug's 500 page.
pub struct Fail(pub Response);

impl IntoResponse for Fail {
    fn into_response(self) -> Response {
        self.0
    }
}

impl From<sqlx_core::error::Error> for Fail {
    fn from(e: sqlx_core::error::Error) -> Self {
        eprintln!("database error: {e}");
        Fail(page(500))
    }
}

pub type R<T> = Result<T, Fail>;

pub fn fail<T>(status: u16) -> R<T> {
    Err(Fail(page(status)))
}

pub fn fail_usage<T>(status: u16, message: &str) -> R<T> {
    Err(Fail(usage(status, message)))
}
