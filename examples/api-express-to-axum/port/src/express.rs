//! What Express and its middleware did around the handlers, rebuilt as tower layers in the original's order:
//! `cors()`, then `express.json()`, then Express' router matching (case-insensitive, trailing slash ignored),
//! then the handlers; unmatched requests get Express' two kinds of 404.

use crate::errors::{json, AppError};
use crate::v8json;
use axum::body::Body;
use axum::extract::{FromRequestParts, Request};
use axum::http::request::Parts;
use axum::http::{header, HeaderMap, HeaderValue, Method, StatusCode, Uri};
use axum::middleware::Next;
use axum::response::{IntoResponse, Response};
use serde_json::{json as j, Value};

/// `req.body`: `None` is `undefined` (no JSON content type, or no body at all).
#[derive(Clone, Debug)]
pub struct JsBody(pub Option<Value>);

/// express.json()'s default limit (100 kb).
const LIMIT: usize = 102_400;

/// `cors()` with its defaults: every response allows any origin, and every OPTIONS request ends here with 204.
pub async fn cors(req: Request, next: Next) -> Response {
    if req.method() == Method::OPTIONS {
        let mut r = StatusCode::NO_CONTENT.into_response();
        let h = r.headers_mut();
        h.insert("access-control-allow-origin", HeaderValue::from_static("*"));
        h.insert("access-control-allow-methods", HeaderValue::from_static("GET,HEAD,PUT,PATCH,POST,DELETE"));
        h.insert("vary", HeaderValue::from_static("Access-Control-Request-Headers"));
        if let Some(v) = req.headers().get("access-control-request-headers") {
            h.insert("access-control-allow-headers", v.clone());
        }
        h.insert(header::CONTENT_LENGTH, HeaderValue::from_static("0"));
        h.insert("x-powered-by", HeaderValue::from_static("Express"));
        return r;
    }
    let conditional = (req.method() == Method::GET || req.method() == Method::HEAD).then(|| req.headers().clone());
    let mut r = next.run(req).await;
    if conditional.is_some_and(|h| r.status().is_success() && fresh(&h, &r)) {
        // res.send(): a fresh conditional GET is a 304 without body and without the content headers
        let tag = r.headers().get(header::ETAG).cloned();
        r = StatusCode::NOT_MODIFIED.into_response();
        if let Some(t) = tag {
            r.headers_mut().insert(header::ETAG, t);
        }
    }
    // Axum's method_not_allowed_fallback still sets `Allow`; Express answered those requests with a plain 404
    r.headers_mut().remove(header::ALLOW);
    r.headers_mut().insert("access-control-allow-origin", HeaderValue::from_static("*"));
    r.headers_mut().insert("x-powered-by", HeaderValue::from_static("Express"));
    r
}

/// The `fresh` package for a response without Last-Modified: If-None-Match decides, Cache-Control: no-cache wins.
fn fresh(req: &HeaderMap, res: &Response) -> bool {
    let get = |k| req.get(k).and_then(|v: &HeaderValue| v.to_str().ok());
    let Some(want) = get(header::IF_NONE_MATCH).filter(|v| !v.is_empty()) else { return false };
    let no_cache = get(header::CACHE_CONTROL).is_some_and(|v| v.split(',').any(|d| d.trim().eq_ignore_ascii_case("no-cache")));
    if no_cache {
        return false;
    }
    if want == "*" {
        return true;
    }
    let Some(tag) = res.headers().get(header::ETAG).and_then(|v| v.to_str().ok()) else { return false };
    let weak = |t: &str| t.strip_prefix("W/").unwrap_or(t).to_string();
    want.split(',').any(|t| weak(t.trim()) == weak(tag))
}

/// media type and charset of a Content-Type header (content-type / type-is rules, simplified to what they accept).
fn content_type(v: &str) -> Option<(String, Option<String>)> {
    let mut it = v.split(';');
    let mt = it.next()?.trim().to_ascii_lowercase();
    let (t, s) = mt.split_once('/')?;
    let tok = |x: &str| !x.is_empty() && x.bytes().all(|b| b.is_ascii_alphanumeric() || b"!#$&^_.+-".contains(&b));
    if !tok(t) || !tok(s) {
        return None;
    }
    let mut charset = None;
    for p in it {
        if let Some((k, v)) = p.split_once('=') {
            if k.trim().eq_ignore_ascii_case("charset") {
                charset = Some(v.trim().trim_matches('"').to_ascii_lowercase());
            }
        }
    }
    Some((mt, charset))
}

/// body-parser's json(): read only `application/json` requests that have a body; an empty body is `{}`; in strict
/// mode the first character must be `{` or `[`, and the error text is built the way body-parser builds it.
pub async fn express_json(req: Request, next: Next) -> Response {
    let (mut parts, body) = req.into_parts();
    let h = &parts.headers;
    let has_body = h.contains_key(header::TRANSFER_ENCODING)
        || h.get(header::CONTENT_LENGTH).and_then(|v| v.to_str().ok()).is_some_and(|v| v.trim().parse::<f64>().is_ok() || v.trim().is_empty());
    let ct = h.get(header::CONTENT_TYPE).and_then(|v| v.to_str().ok()).and_then(content_type);
    let mut parsed = None;
    if has_body {
        if let Some((mt, charset)) = ct {
            if mt == "application/json" {
                let charset = charset.unwrap_or_else(|| "utf-8".into());
                if !charset.starts_with("utf-") {
                    return AppError::js(format!("unsupported charset \"{}\"", charset.to_uppercase())).into_response();
                }
                let declared = h.get(header::CONTENT_LENGTH).and_then(|v| v.to_str().ok()).and_then(|v| v.trim().parse::<usize>().ok());
                if declared.is_some_and(|n| n > LIMIT) {
                    return AppError::js("request entity too large").into_response();
                }
                let bytes = match axum::body::to_bytes(body, LIMIT).await {
                    Ok(b) => b,
                    Err(_) => return AppError::js("request entity too large").into_response(),
                };
                let text = String::from_utf8_lossy(&bytes);
                let text = text.strip_prefix('\u{feff}').unwrap_or(&text);
                match parse_strict(text) {
                    Ok(v) => parsed = Some(v),
                    Err(m) => return AppError::js(m).into_response(),
                }
                parts.extensions.insert(JsBody(parsed));
                return next.run(Request::from_parts(parts, Body::empty())).await;
            }
        }
    }
    parts.extensions.insert(JsBody(parsed));
    next.run(Request::from_parts(parts, body)).await
}

fn parse_strict(text: &str) -> Result<Value, String> {
    if text.is_empty() {
        return Ok(j!({}));
    }
    let first = text.chars().find(|c| !matches!(c, ' ' | '\t' | '\n' | '\r'));
    if first != Some('{') && first != Some('[') {
        // body-parser parses a copy with the rest replaced by '#' and puts the original text back in the message
        let Some(first) = first else {
            return Err(v8json::parse("").unwrap_err());
        };
        let index = text.find(first).unwrap_or(0);
        let partial: String = text[..index].to_string() + &"#".repeat(text[index..].encode_utf16().count());
        let msg = v8json::parse(&partial).unwrap_err();
        let rest: Vec<u16> = text[index..].encode_utf16().collect();
        let mut out = String::new();
        let mut run = 0usize;
        let flush = |out: &mut String, run: &mut usize| {
            if *run > 0 {
                out.push_str(&String::from_utf16_lossy(&rest[..(*run).min(rest.len())]));
                *run = 0;
            }
        };
        for c in msg.chars() {
            if c == '#' {
                run += 1;
            } else {
                flush(&mut out, &mut run);
                out.push(c);
            }
        }
        flush(&mut out, &mut run);
        return Err(out);
    }
    v8json::parse(text)
}

/// The routes in the order Express registers them. `:x` is a parameter (one non-empty segment).
const ROUTES: &[(&str, &str)] = &[
    ("GET", "/"),
    ("POST", "/api/users"),
    ("POST", "/api/users/login"),
    ("GET", "/api/user"),
    ("PUT", "/api/user"),
    ("GET", "/api/articles"),
    ("POST", "/api/articles"),
    ("GET", "/api/articles/feed"),
    ("GET", "/api/articles/:slug"),
    ("PUT", "/api/articles/:slug"),
    ("DELETE", "/api/articles/:slug"),
    ("POST", "/api/articles/:slug/favorite"),
    ("DELETE", "/api/articles/:slug/favorite"),
    ("GET", "/api/articles/:slug/comments"),
    ("POST", "/api/articles/:slug/comments"),
    ("DELETE", "/api/articles/:slug/comments/:commentId"),
    ("GET", "/api/profiles/:username"),
    ("POST", "/api/profiles/:username/follow"),
    ("DELETE", "/api/profiles/:username/follow"),
    ("GET", "/api/tags"),
];

/// Express matches routes case-insensitively and ignores one trailing slash; Axum does neither. Before Axum routes
/// the request, find the Express route the way Express would (first match in registration order, for this method)
/// and rewrite the path to its canonical spelling, keeping the parameters as they were sent.
pub fn express_path(mut req: Request) -> Request {
    let method = if req.method() == Method::HEAD { "GET" } else { req.method().as_str() };
    let path = req.uri().path().to_string();
    let trimmed = if path.len() > 1 { path.strip_suffix('/').unwrap_or(&path) } else { &path };
    let segs: Vec<&str> = trimmed.split('/').skip(1).collect();
    for (m, tpl) in ROUTES {
        if *m != method {
            continue;
        }
        let t: Vec<&str> = tpl.split('/').skip(1).collect();
        if *tpl == "/" {
            if trimmed == "/" {
                break;
            }
            continue;
        }
        if t.len() != segs.len() {
            continue;
        }
        let ok = t.iter().zip(&segs).all(|(a, b)| if a.starts_with(':') { !b.is_empty() } else { a.eq_ignore_ascii_case(b) });
        if ok {
            let canon: Vec<&str> = t.iter().zip(&segs).map(|(a, b)| if a.starts_with(':') { *b } else { *a }).collect();
            let new_path = format!("/{}", canon.join("/"));
            if new_path != path {
                let pq = match req.uri().query() {
                    Some(q) => format!("{new_path}?{q}"),
                    None => new_path,
                };
                let mut p = req.uri().clone().into_parts();
                if let Ok(x) = pq.parse() {
                    p.path_and_query = Some(x);
                    if let Ok(u) = Uri::from_parts(p) {
                        *req.uri_mut() = u;
                    }
                }
            }
            break;
        }
    }
    req
}

/// What Express answered when no route matched: `app.get("/*any")` gives the JSON 404 for GET (and HEAD); any other
/// method reaches Express' final handler and its HTML page. Axum's 405 for a known path never happens in Express.
pub async fn not_found(req: Request) -> Response {
    // Express decodes a route's parameters when the route's path matches, before it looks at the method: a path that
    // fits a route with a parameter it cannot decode is a 500, whatever the method.
    let path = req.uri().path();
    let trimmed = if path.len() > 1 { path.strip_suffix('/').unwrap_or(path) } else { path };
    let segs: Vec<&str> = trimmed.split('/').skip(1).collect();
    for (_, tpl) in ROUTES {
        let t: Vec<&str> = tpl.split('/').skip(1).collect();
        if *tpl == "/" || t.len() != segs.len() {
            continue;
        }
        let fits = t.iter().zip(&segs).all(|(a, b)| if a.starts_with(':') { !b.is_empty() } else { a.eq_ignore_ascii_case(b) });
        if fits {
            for (a, b) in t.iter().zip(&segs) {
                if a.starts_with(':') && crate::js::decode_uri_component(b).is_none() {
                    return AppError::js(format!("Failed to decode param '{b}'")).into_response();
                }
            }
        }
    }
    if req.method() == Method::GET || req.method() == Method::HEAD {
        return json(StatusCode::NOT_FOUND, j!({ "errors": { "body": ["Not found"] } }));
    }
    let msg = format!("Cannot {} {}", req.method(), encode_url(req.uri().path()));
    let body = format!(
        "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<title>Error</title>\n</head>\n<body>\n<pre>{}</pre>\n</body>\n</html>\n",
        escape_html(&msg)
    );
    let mut r = (StatusCode::NOT_FOUND, body).into_response();
    let h = r.headers_mut();
    h.insert(header::CONTENT_TYPE, HeaderValue::from_static("text/html; charset=utf-8"));
    h.insert("content-security-policy", HeaderValue::from_static("default-src 'none'"));
    h.insert("x-content-type-options", HeaderValue::from_static("nosniff"));
    r
}

fn escape_html(s: &str) -> String {
    s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;").replace('\'', "&#39;")
}

/// encodeurl: percent-encode what is not allowed in a URL, keep existing escapes.
fn encode_url(s: &str) -> String {
    let b = s.as_bytes();
    let mut out = String::new();
    let mut i = 0;
    while i < b.len() {
        let c = b[i];
        let ok = matches!(c, 0x21 | 0x23..=0x3b | 0x3d | 0x3f..=0x5f | 0x61..=0x7a | 0x7c | 0x7e);
        if c == b'%' && i + 2 < b.len() + 1 && b.get(i + 1).is_some_and(|x| x.is_ascii_hexdigit()) && b.get(i + 2).is_some_and(|x| x.is_ascii_hexdigit()) {
            out.push('%');
        } else if ok && c != b'%' {
            out.push(c as char);
        } else {
            out.push_str(&format!("%{c:02X}"));
        }
        i += 1;
    }
    out
}

/// A path parameter: segment `N` of the (canonical) path, decoded with decodeURIComponent. Express answers a
/// parameter it cannot decode with "Failed to decode param '...'" (a 500 through the original's error handler).
pub struct Seg<const N: usize>(pub String);

impl<S: Send + Sync, const N: usize> FromRequestParts<S> for Seg<N> {
    type Rejection = AppError;
    async fn from_request_parts(parts: &mut Parts, _: &S) -> Result<Self, AppError> {
        let path = parts.uri.path();
        let path = if path.len() > 1 { path.strip_suffix('/').unwrap_or(path) } else { path };
        let raw = path.split('/').nth(N).unwrap_or("");
        crate::js::decode_uri_component(raw)
            .map(Seg)
            .ok_or_else(|| AppError::js(format!("Failed to decode param '{raw}'")))
    }
}

#[cfg(test)]
mod tests {
    use super::parse_strict;
    #[test]
    fn strict_errors() {
        assert_eq!(parse_strict("null").unwrap_err(), "Unexpected token 'n', \"null\" is not valid JSON");
        assert_eq!(parse_strict("  ").unwrap_err(), "Unexpected end of JSON input");
        assert_eq!(parse_strict("").unwrap(), serde_json::json!({}));
    }
}
