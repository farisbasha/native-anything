//! What Spring does around the controllers, in its order: the JWT filter, Spring Security's access rules (401 with no
//! body before routing), Spring MVC's OPTIONS and 405 answers, `@RequestBody` reading with Jackson's
//! `UNWRAP_ROOT_VALUE`, and Spring Boot's JSON error page.

use crate::db::{find_user, User};
use crate::AppState;
use axum::body::Body;
use axum::extract::{FromRequestParts, Request, State};
use axum::http::request::Parts;
use axum::http::{header, HeaderMap, HeaderValue, Method, StatusCode};
use axum::middleware::Next;
use axum::response::{IntoResponse, Response};
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use hmac::{Hmac, Mac};
use serde_json::{json, Map, Value};
use sha2::Sha512;

/// What Spring answers when it stops a request.
#[derive(Debug)]
pub enum Fail {
    /// a status and no body (`response.sendError` with an empty body, Spring Security's 401, 400 and 415 of MVC)
    Empty(u16, Vec<(&'static str, String)>),
    /// Spring Boot's `/error` page as JSON (timestamp, status, error, path)
    Boot(u16),
    /// a JSON body the application writes
    Json(u16, Value),
}

pub type R<T> = Result<T, Fail>;

pub fn bad_request() -> Fail {
    Fail::Empty(400, vec![])
}
pub fn unauthorized() -> Fail {
    Fail::Empty(401, vec![])
}

impl From<sqlx_core::Error> for Fail {
    fn from(e: sqlx_core::Error) -> Self {
        eprintln!("database error: {e}");
        Fail::Boot(500)
    }
}

/// Marker for the outer layer, which knows the request path the error page names.
#[derive(Clone, Copy)]
struct BootPage(u16);

pub fn json(status: StatusCode, v: Value) -> Response {
    let mut r = (status, v.to_string()).into_response();
    // Spring writes `application/json` without a charset
    r.headers_mut().insert(header::CONTENT_TYPE, HeaderValue::from_static("application/json"));
    r
}

impl IntoResponse for Fail {
    fn into_response(self) -> Response {
        match self {
            Fail::Empty(s, headers) => {
                let mut r = StatusCode::from_u16(s).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR).into_response();
                for (k, v) in headers {
                    if let Ok(v) = HeaderValue::from_str(&v) {
                        r.headers_mut().insert(k, v);
                    }
                }
                r
            }
            Fail::Boot(s) => {
                let mut r = StatusCode::from_u16(s).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR).into_response();
                r.extensions_mut().insert(BootPage(s));
                r
            }
            Fail::Json(s, v) => json(StatusCode::from_u16(s).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR), v),
        }
    }
}

fn reason(s: u16) -> &'static str {
    match s {
        400 => "Bad Request",
        403 => "Forbidden",
        404 => "Not Found",
        500 => "Internal Server Error",
        _ => "Error",
    }
}

/// Outermost layer: renders `Fail::Boot` as Spring Boot's error JSON for the path the client asked for.
pub async fn boot_error_page(req: Request, next: Next) -> Response {
    let path = req.uri().path().to_string();
    let r = next.run(req).await;
    let Some(BootPage(s)) = r.extensions().get::<BootPage>().copied() else { return r };
    let ts = chrono::Utc::now().format("%Y-%m-%dT%H:%M:%S%.3f+00:00").to_string();
    json(r.status(), json!({ "timestamp": ts, "status": s, "error": reason(s), "path": path }))
}

// ---- JWT (jjwt HS512 in the original; the token is only ever read back by the same service)

const SECRET: &[u8] = b"nRvyYC4soFxBdZ-F-5Nnzz5USXstR1YylsTd-mA0aKtI9HUlriGrtkf-TiuDapkLiUCogO3JOK7kwZisrHp6wA";
const SESSION_SECONDS: i64 = 86400;

fn sign_part(input: &str) -> String {
    let mut m = <Hmac<Sha512>>::new_from_slice(SECRET).expect("any key length");
    m.update(input.as_bytes());
    URL_SAFE_NO_PAD.encode(m.finalize().into_bytes())
}

pub fn to_token(user_id: &str) -> String {
    let now = chrono::Utc::now().timestamp();
    let h = URL_SAFE_NO_PAD.encode(br#"{"alg":"HS512","typ":"JWT"}"#);
    let p = URL_SAFE_NO_PAD.encode(json!({ "iat": now, "exp": now + SESSION_SECONDS, "sub": user_id }).to_string());
    let input = format!("{h}.{p}");
    let s = sign_part(&input);
    format!("{input}.{s}")
}

/// `getSub(token)`: the subject of a valid, unexpired HS512 token; anything else is an anonymous request.
pub fn token_sub(token: &str) -> Option<String> {
    let parts: Vec<&str> = token.split('.').collect();
    if parts.len() != 3 {
        return None;
    }
    let header: Value = serde_json::from_slice(&URL_SAFE_NO_PAD.decode(parts[0]).ok()?).ok()?;
    if header.get("alg")?.as_str()? != "HS512" {
        return None;
    }
    if sign_part(&format!("{}.{}", parts[0], parts[1])) != parts[2] {
        return None;
    }
    let claims: Value = serde_json::from_slice(&URL_SAFE_NO_PAD.decode(parts[1]).ok()?).ok()?;
    if let Some(exp) = claims.get("exp") {
        if exp.as_f64()? <= chrono::Utc::now().timestamp() as f64 {
            return None;
        }
    }
    claims.get("sub")?.as_str().map(str::to_string)
}

/// `header.split(" ")[1]`: Java drops trailing empty strings; the token is the second element, whatever the scheme.
pub fn token_of(headers: &HeaderMap) -> Option<String> {
    let h = String::from_utf8_lossy(headers.get(header::AUTHORIZATION)?.as_bytes()).into_owned();
    let mut parts: Vec<&str> = h.split(' ').collect();
    while parts.last() == Some(&"") {
        parts.pop();
    }
    parts.get(1).map(|s| s.to_string())
}

#[derive(Clone)]
pub struct Principal(pub Option<User>);

/// JwtTokenFilter, then WebSecurityConfig: a request that is not public needs an authenticated user (401, no body).
pub async fn security(State(st): State<AppState>, mut req: Request, next: Next) -> Response {
    let user = match token_of(req.headers()).and_then(|t| token_sub(&t)) {
        Some(sub) => match find_user(&st.db, "id", Some(&sub)).await {
            Ok(u) => u,
            Err(e) => return e.into_response(),
        },
        None => None,
    };
    let public = req.method() == Method::OPTIONS || permitted(req.method(), req.uri().path());
    if !public && user.is_none() {
        return unauthorized().into_response();
    }
    req.extensions_mut().insert(Principal(user));
    next.run(req).await
}

fn permitted(m: &Method, path: &str) -> bool {
    let root_or_below = |p: &str| path == p || path.starts_with(&format!("{p}/"));
    if m == Method::GET && path == "/articles/feed" {
        return false;
    }
    root_or_below("/graphiql")
        || root_or_below("/graphql")
        || (m == Method::POST && (path == "/users" || path == "/users/login"))
        || (m == Method::GET && (root_or_below("/articles") || root_or_below("/profiles") || path == "/tags"))
}

impl<S: Send + Sync> FromRequestParts<S> for Principal {
    type Rejection = Fail;
    async fn from_request_parts(parts: &mut Parts, _: &S) -> Result<Self, Fail> {
        Ok(parts.extensions.get::<Principal>().cloned().unwrap_or(Principal(None)))
    }
}

/// The routes the original serves, for Spring MVC's 405 and OPTIONS answers. `*` is one path segment.
const ROUTES: &[(&str, &str)] = &[
    ("POST", "/users"),
    ("POST", "/users/login"),
    ("GET", "/user"),
    ("PUT", "/user"),
    ("POST", "/articles"),
    ("GET", "/articles"),
    ("GET", "/articles/feed"),
    ("GET", "/articles/*"),
    ("PUT", "/articles/*"),
    ("DELETE", "/articles/*"),
    ("POST", "/articles/*/favorite"),
    ("DELETE", "/articles/*/favorite"),
    ("POST", "/articles/*/comments"),
    ("GET", "/articles/*/comments"),
    ("DELETE", "/articles/*/comments/*"),
    ("GET", "/profiles/*"),
    ("POST", "/profiles/*/follow"),
    ("DELETE", "/profiles/*/follow"),
    ("GET", "/tags"),
];

fn allowed(path: &str) -> Vec<&'static str> {
    let segs: Vec<&str> = path.split('/').collect();
    let mut out: Vec<&'static str> = Vec::new();
    for (m, tpl) in ROUTES {
        let t: Vec<&str> = tpl.split('/').collect();
        if t.len() == segs.len() && t.iter().zip(&segs).all(|(a, b)| if *a == "*" { !b.is_empty() } else { a == b }) && !out.contains(m) {
            out.push(m);
        }
    }
    out
}

/// One trailing slash is ignored, as in the original (trailing-slash matching of Spring MVC 5).
pub fn trim(path: &str) -> &str {
    if path.len() > 1 { path.strip_suffix('/').unwrap_or(path) } else { path }
}

/// OPTIONS on a route the original has: 200 with `Allow` and no body.
pub async fn options(req: Request, next: Next) -> Response {
    if req.method() != Method::OPTIONS {
        return next.run(req).await;
    }
    let a = allowed(trim(req.uri().path()));
    if a.is_empty() {
        return next.run(req).await;
    }
    let mut list: Vec<&str> = Vec::new();
    if a.contains(&"GET") {
        list.extend(["GET", "HEAD"]);
    }
    for m in a.iter().chain(["OPTIONS"].iter()) {
        if !list.contains(m) {
            list.push(m);
        }
    }
    Fail::Empty(200, vec![("allow", list.join(","))]).into_response()
}

/// Router fallback: a known path with another method is 405 with `Allow`; anything else is the 404 error page.
pub async fn not_found(req: Request) -> Response {
    let a = allowed(trim(req.uri().path()));
    if !a.is_empty() {
        return Fail::Empty(405, vec![("allow", a.join(","))]).into_response();
    }
    Fail::Boot(404).into_response()
}

/// The path is matched with one trailing slash removed.
pub fn strip_trailing_slash(mut req: Request<Body>) -> Request<Body> {
    let p = req.uri().path();
    if p.len() > 1 && p.ends_with('/') {
        let new = match req.uri().query() {
            Some(q) => format!("{}?{q}", trim(p)),
            None => trim(p).to_string(),
        };
        if let Ok(u) = new.parse() {
            *req.uri_mut() = u;
        }
    }
    req
}

/// A path parameter, decoded; an undecodable one is a 400 with no body.
pub fn segment(parts: &Parts, n: usize) -> R<String> {
    let raw = trim(parts.uri.path()).split('/').nth(n).unwrap_or("");
    decode(raw).ok_or_else(bad_request)
}

fn decode(s: &str) -> Option<String> {
    let b = s.as_bytes();
    let mut out = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        if b[i] == b'%' {
            let h = |c: Option<&u8>| c.and_then(|c| (*c as char).to_digit(16));
            out.push((h(b.get(i + 1))? * 16 + h(b.get(i + 2))?) as u8);
            i += 3;
        } else {
            out.push(b[i]);
            i += 1;
        }
    }
    String::from_utf8(out).ok()
}

// ---- @RequestBody

#[derive(Clone, Copy)]
pub enum FieldType {
    Str,
    StrList,
}

/// A field of the request bean: `None` absent, `Some(None)` JSON null.
pub type Bean = Map<String, Value>;

fn media_type(h: Option<&HeaderValue>) -> Option<Option<(String, String)>> {
    let h = h?;
    let s = String::from_utf8_lossy(h.as_bytes()).into_owned();
    let main = s.split(';').next().unwrap_or("").trim().to_ascii_lowercase();
    let ok = |x: &str| !x.is_empty() && !x.contains(|c: char| c.is_whitespace() || c == '/' || c == ',');
    Some(match main.split_once('/') {
        Some((t, st)) if ok(t) && ok(st) => Some((t.to_string(), st.to_string())),
        _ => None,
    })
}

fn coerce(v: &Value) -> R<Value> {
    match v {
        Value::Null | Value::String(_) => Ok(v.clone()),
        Value::Number(n) => Ok(Value::String(n.to_string())),
        Value::Bool(b) => Ok(Value::String(b.to_string())),
        _ => Err(bad_request()),
    }
}

/// Spring Security's StrictHttpFirewall: a form POST whose parameter names or values hold control or unassigned
/// characters is refused (a 500 through the error page). JSON sent as a form has a newline in its first name.
fn reject_unprintable_form(raw: &[u8]) -> R<()> {
    let text = String::from_utf8_lossy(raw);
    for pair in text.split('&') {
        let (k, v) = pair.split_once('=').unwrap_or((pair, ""));
        for x in [k, v] {
            let d = decode(&x.replace('+', " ")).unwrap_or_else(|| x.to_string());
            if d.chars().any(|c| c.is_control() || matches!(c, '\u{fdd0}'..='\u{fdef}' | '\u{fffe}' | '\u{ffff}')) {
                return Err(Fail::Boot(500));
            }
        }
    }
    Ok(())
}

/// `@RequestBody` with `UNWRAP_ROOT_VALUE`: media type (415), one root named `root` (else 400), string fields coerced
/// from scalars, unknown fields ignored.
pub fn read_bean(method: &Method, headers: &HeaderMap, raw: &[u8], root: &str, fields: &[(&str, FieldType)]) -> R<Bean> {
    let accept = || Fail::Empty(415, vec![("accept", "application/json, application/*+json".into())]);
    let mt = match media_type(headers.get(header::CONTENT_TYPE)) {
        None if raw.is_empty() => return Err(bad_request()),
        None => return Err(accept()),
        Some(mt) => mt,
    };
    if let Some((t, st)) = &mt {
        if t == "application" && st == "x-www-form-urlencoded" && method == Method::POST {
            reject_unprintable_form(raw)?;
        }
    }
    let json_type = matches!(&mt, Some((t, st)) if t == "application" && (st == "json" || (st.len() > 5 && st.ends_with("+json"))));
    if !json_type {
        return Err(accept());
    }
    if raw.is_empty() {
        return Err(bad_request());
    }
    // Jackson reads one value and ignores what follows it (FAIL_ON_TRAILING_TOKENS is off). Fields are read raw, so a
    // number keeps its source text.
    use serde_json::value::RawValue;
    let root_raw: Box<RawValue> = match serde_json::Deserializer::from_slice(raw).into_iter::<Box<RawValue>>().next() {
        Some(Ok(v)) => v,
        _ => return Err(bad_request()),
    };
    let Ok(doc) = serde_json::from_str::<Map<String, Value>>(root_raw.get()) else { return Err(bad_request()) };
    if doc.len() != 1 || !doc.contains_key(root) {
        return Err(bad_request());
    }
    let Ok(raws) = serde_json::from_str::<std::collections::HashMap<String, Box<RawValue>>>(root_raw.get()) else { return Err(bad_request()) };
    let Ok(inner) = serde_json::from_str::<std::collections::HashMap<String, Box<RawValue>>>(raws[root].get()) else { return Err(bad_request()) };
    let mut out = Map::new();
    for (name, ty) in fields {
        let Some(rv) = inner.get(*name) else { continue };
        let v: Value = serde_json::from_str(rv.get()).map_err(|_| bad_request())?;
        let text = |v: &Value, raw: &str| -> R<Value> {
            match v {
                Value::Number(_) => Ok(Value::String(raw.trim().to_string())),
                other => coerce(other),
            }
        };
        let v = match ty {
            FieldType::Str => text(&v, rv.get())?,
            FieldType::StrList => match &v {
                Value::Null => Value::Null,
                Value::Array(_) => {
                    let items: Vec<Box<RawValue>> = serde_json::from_str(rv.get()).map_err(|_| bad_request())?;
                    let mut list = Vec::new();
                    for it in items {
                        let iv: Value = serde_json::from_str(it.get()).map_err(|_| bad_request())?;
                        list.push(text(&iv, it.get())?);
                    }
                    Value::Array(list)
                }
                _ => return Err(bad_request()),
            },
        };
        out.insert(name.to_string(), v);
    }
    Ok(out)
}

/// A string field: `None` when absent or null.
pub fn s(b: &Bean, k: &str) -> Option<String> {
    b.get(k).and_then(Value::as_str).map(str::to_string)
}

/// `@NotBlank` (Hibernate Validator: `trim().length() > 0`). Java's `String.trim` removes only characters up to
/// U+0020, so a no-break space is not blank; Rust's `trim` would remove it.
pub fn blank(v: Option<&str>) -> bool {
    v.is_none_or(|v| v.trim_matches(|c: char| c <= ' ').is_empty())
}

/// `{"errors":{"field":["message", ...]}}` with 422.
#[derive(Default)]
pub struct FieldErrors(Map<String, Value>);

impl FieldErrors {
    pub fn add(&mut self, field: &str, msg: &str) {
        let e = self.0.entry(field.to_string()).or_insert_with(|| Value::Array(vec![]));
        if let Value::Array(a) = e {
            a.push(Value::from(msg));
        }
    }
    pub fn check(self) -> R<()> {
        if self.0.is_empty() { Ok(()) } else { Err(Fail::Json(422, json!({ "errors": self.0 }))) }
    }
}

// ---- before Spring Security's filters: Tomcat, the firewall, CORS

/// Tomcat's own page for an encoded slash or backslash in the path (ALLOW_ENCODED_SLASH and ALLOW_BACKSLASH off).
const TOMCAT_400: &str = r#"<!doctype html><html lang="en"><head><title>HTTP Status 400 – Bad Request</title><style type="text/css">body {font-family:Tahoma,Arial,sans-serif;} h1, h2, h3, b {color:white;background-color:#525D76;} h1 {font-size:22px;} h2 {font-size:16px;} h3 {font-size:14px;} p {font-size:12px;} a {color:black;} .line {height:1px;background-color:#525D76;border:none;}</style></head><body><h1>HTTP Status 400 – Bad Request</h1></body></html>"#;

const CORS_METHODS: &[&str] = &["HEAD", "GET", "POST", "PUT", "DELETE", "PATCH"];
const CORS_HEADERS: &[&str] = &["Authorization", "Cache-Control", "Content-Type"];
const KNOWN_METHODS: &[&str] = &["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "TRACE"];

/// StrictHttpFirewall (Spring Security 5.6 defaults) on the raw path: `;`, `\`, `%25`, `%2E`, `%00`, `//`, `.` and
/// `..` segments are refused before any filter; the refusal ends as a 401 with no body and no `Vary`.
fn firewall_refuses(raw: &str) -> bool {
    [";", "%3b", "%3B", "\\", "%25", "%2e", "%2E", "%00", "//"].iter().any(|s| raw.contains(s))
        || raw.split('/').any(|seg| seg == "." || seg == "..")
}

/// CorsUtils.isCorsRequest: an Origin that is not this request's own scheme, host and port.
fn same_origin(headers: &HeaderMap, origin: &str) -> bool {
    let Some(rest) = origin.strip_prefix("http://") else { return false };
    let (ohost, oport) = match rest.rsplit_once(':') {
        Some((h, p)) => (h, p),
        None => (rest, "80"),
    };
    let host = headers.get(header::HOST).and_then(|h| h.to_str().ok()).unwrap_or("");
    let (h, p) = match host.rsplit_once(':') {
        Some((h, p)) => (h, p),
        None => (host, "80"),
    };
    ohost == h && oport == p
}

fn cors_reject() -> Response {
    // DefaultCorsProcessor.rejectRequest: 403, a plain body, no content type
    let mut r = (StatusCode::FORBIDDEN, "Invalid CORS request").into_response();
    r.headers_mut().remove(header::CONTENT_TYPE);
    r
}

fn add_vary(r: &mut Response) {
    for v in ["Origin", "Access-Control-Request-Method", "Access-Control-Request-Headers"] {
        r.headers_mut().append(header::VARY, HeaderValue::from_static(v));
    }
}

/// Tomcat, then the firewall, then Spring Security's CorsFilter (the original's `corsConfigurationSource`): `Vary` on
/// every response that gets this far, a preflight or a refused cross-origin request answered here.
pub async fn front(req: Request, next: Next) -> Response {
    let raw = req.uri().path().to_string();
    if ["%2f", "%2F", "%5c", "%5C"].iter().any(|s| raw.contains(s)) {
        let mut r = (StatusCode::BAD_REQUEST, TOMCAT_400).into_response();
        r.headers_mut().insert(header::CONTENT_TYPE, HeaderValue::from_static("text/html;charset=utf-8"));
        // ErrorReportValve sets the response locale from the request's (Accept-Language, else the server default: en) and says so
        r.headers_mut().insert(header::CONTENT_LANGUAGE, HeaderValue::from_static("en"));
        return r;
    }
    if firewall_refuses(&raw) {
        return StatusCode::UNAUTHORIZED.into_response();
    }
    let mut r = cors_and_chain(req, next).await;
    security_headers(&mut r);
    r
}

/// Spring Security 5's default `HeaderWriterFilter` (the original's `WebSecurityConfig` keeps `http.headers()` as it
/// is): it sits before `CorsFilter` and writes on every response of the filter chain, the CORS refusals, the
/// preflight answers, 401/403 from the entry point and the Boot error page included. Each writer leaves a header the
/// response already has. `HstsHeaderWriter` writes only on HTTPS. Rule headers.01 of packs/spring-to-axum.
fn security_headers(r: &mut Response) {
    let not_modified = r.status() == StatusCode::NOT_MODIFIED;
    let h = r.headers_mut();
    // CacheControlHeadersWriter: all three, and only when none of them is set yet
    if !h.contains_key(header::CACHE_CONTROL) && !h.contains_key(header::EXPIRES) && !h.contains_key(header::PRAGMA) && !not_modified {
        h.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-cache, no-store, max-age=0, must-revalidate"));
        h.insert(header::PRAGMA, HeaderValue::from_static("no-cache"));
        h.insert(header::EXPIRES, HeaderValue::from_static("0"));
    }
    h.entry(header::X_CONTENT_TYPE_OPTIONS).or_insert(HeaderValue::from_static("nosniff"));
    h.entry(header::X_XSS_PROTECTION).or_insert(HeaderValue::from_static("1; mode=block"));
    h.entry(header::X_FRAME_OPTIONS).or_insert(HeaderValue::from_static("DENY"));
}

/// Spring Security's CorsFilter (the original's `corsConfigurationSource`), then the rest of the chain.
async fn cors_and_chain(req: Request, next: Next) -> Response {
    let origin = req.headers().get(header::ORIGIN).map(|v| String::from_utf8_lossy(v.as_bytes()).into_owned());
    let mut cross = false;
    if let Some(origin) = origin.filter(|o| !same_origin(req.headers(), o)) {
        let acrm = req.headers().get("access-control-request-method").map(|v| String::from_utf8_lossy(v.as_bytes()).into_owned());
        let preflight = req.method() == Method::OPTIONS && acrm.is_some();
        let method = if preflight { acrm.clone().unwrap_or_default() } else { req.method().to_string() };
        let refused = origin.trim().is_empty() || !KNOWN_METHODS.contains(&method.as_str()) || !CORS_METHODS.contains(&method.as_str());
        if refused {
            let mut r = cors_reject();
            add_vary(&mut r);
            return r;
        }
        if preflight {
            let requested: Vec<String> = req
                .headers()
                .get_all("access-control-request-headers")
                .iter()
                .flat_map(|v| String::from_utf8_lossy(v.as_bytes()).split(',').map(|h| h.trim().to_string()).collect::<Vec<_>>())
                .filter(|h| !h.is_empty())
                .collect();
            let allowed: Vec<String> = requested.iter().filter(|h| CORS_HEADERS.iter().any(|a| a.eq_ignore_ascii_case(h))).cloned().collect();
            let mut r = if !requested.is_empty() && allowed.is_empty() {
                cors_reject()
            } else {
                let mut r = StatusCode::OK.into_response();
                let h = r.headers_mut();
                h.insert("access-control-allow-origin", HeaderValue::from_static("*"));
                h.insert("access-control-allow-methods", HeaderValue::from_static("HEAD,GET,POST,PUT,DELETE,PATCH"));
                if let Ok(v) = HeaderValue::from_str(&allowed.join(", ")) {
                    if !allowed.is_empty() {
                        h.insert("access-control-allow-headers", v);
                    }
                }
                r
            };
            add_vary(&mut r);
            return r;
        }
        cross = true;
    }
    let mut r = next.run(req).await;
    add_vary(&mut r);
    if cross {
        r.headers_mut().insert("access-control-allow-origin", HeaderValue::from_static("*"));
    }
    r
}
