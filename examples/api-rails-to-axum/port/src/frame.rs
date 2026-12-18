//! The headers the original's stack adds around the controllers (Rails 8.0.3, Rack 3, rack-cors 3.0, Doorkeeper,
//! the original's config). Which ones an answer gets depends on how far into the stack it was made, so `dispatch`
//! says that with a `Kind`. Rules headers.01 to headers.06 of packs/rails-to-axum.

use axum::http::{header, HeaderMap, HeaderValue, Method};
use axum::response::Response;

/// How far into the original's middleware stack the answer was made.
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Kind {
    /// A controller (or Doorkeeper's) `render`: default headers, `Vary: Accept`, Rack::ETag.
    Rendered,
    /// An `ActionDispatch::Response` without `render` (`head`, Doorkeeper's `response_body =`): default headers and
    /// Rack::ETag, no `Vary: Accept`.
    Head,
    /// `ActionDispatch::ShowExceptions` + `PublicExceptions` (routing 404, parse errors, 500): outside both.
    Exception,
}

/// `config.action_dispatch.default_headers` of Rails 8.0 (load_defaults 8.0), set on every `ActionDispatch::Response`.
fn default_headers(h: &mut HeaderMap) {
    for (k, v) in [
        ("x-frame-options", "SAMEORIGIN"),
        ("x-xss-protection", "0"),
        ("x-content-type-options", "nosniff"),
        ("x-permitted-cross-domain-policies", "none"),
        ("referrer-policy", "strict-origin-when-cross-origin"),
    ] {
        h.entry(k).or_insert(HeaderValue::from_static(v));
    }
}

/// `AbstractController::Rendering#_set_vary_header`: `Vary: Accept` when no `Vary` is set and
/// `request.should_apply_vary_header?` (no `format` parameter, an `Accept` that is present and not browser-like).
fn vary_accept(h: &mut HeaderMap, accept: &str, format_param: bool) {
    let browser_like = regex_lite_browser(accept);
    if h.contains_key(header::VARY) || format_param || accept.is_empty() || browser_like {
        return;
    }
    h.insert(header::VARY, HeaderValue::from_static("Accept"));
}

/// `BROWSER_LIKE_ACCEPTS = /,\s*\*\/\*|\*\/\*\s*,/`
fn regex_lite_browser(accept: &str) -> bool {
    accept.match_indices("*/*").any(|(i, _)| {
        accept[..i].trim_end_matches(char::is_whitespace).ends_with(',') || accept[i + 3..].trim_start_matches(char::is_whitespace).starts_with(',')
    })
}

/// The length of the body an answer was built with (see `respond` in main.rs), for Rack::ETag.
#[derive(Clone, Copy)]
pub struct BodyLen(pub usize);

/// Rack::ETag as Rails configures it: a 200 or 201 with a body gets `max-age=0, private, must-revalidate` (and a weak
/// ETag, not ported), anything else `no-cache`; an answer that set its own `Cache-Control` keeps it.
fn rack_etag(h: &mut HeaderMap, status: u16, body_len: usize) {
    let v = if (status == 200 || status == 201) && body_len > 0 { "max-age=0, private, must-revalidate" } else { "no-cache" };
    h.entry(header::CACHE_CONTROL).or_insert(HeaderValue::from_static(v));
}

/// The headers of the original's stack for an answer of this kind.
pub fn app(r: &mut Response, kind: Kind, accept: &str, format_param: bool) {
    if kind == Kind::Exception {
        return;
    }
    let status = r.status().as_u16();
    let body_len = r.extensions().get::<BodyLen>().map_or(0, |b| b.0);
    let h = r.headers_mut();
    if kind == Kind::Rendered {
        vary_accept(h, accept, format_param);
    }
    rack_etag(h, status, body_len);
    default_headers(h);
}

/// config/initializers/cors.rb: rack-cors 3.0 first in the stack, `origins "*"`, resources `/api/*` and `/oauth/*`
/// with `headers: :any` and methods get, post, put, delete, destroy.
fn resource(path: &str) -> bool {
    path.starts_with("/api/") || path.starts_with("/oauth/")
}

const METHODS: &str = "GET, POST, PUT, DELETE, DESTROY";

/// `Rack::Cors#call` for a preflight (OPTIONS with `Origin` and `Access-Control-Request-Method`): answered before the
/// application, 200 with no body; the CORS headers only when a resource matches and allows the method.
pub fn preflight(method: &Method, path: &str, headers: &HeaderMap) -> Option<Response> {
    if *method != Method::OPTIONS || !headers.contains_key(header::ORIGIN) {
        return None;
    }
    let acrm = headers.get(header::ACCESS_CONTROL_REQUEST_METHOD)?;
    let mut r = Response::new(axum::body::Body::empty());
    let allowed = ["get", "post", "put", "delete", "destroy"].contains(&acrm.to_str().unwrap_or("").to_lowercase().as_str());
    if resource(path) && allowed {
        let h = r.headers_mut();
        cors_headers(h);
        if let Some(asked) = headers.get(header::ACCESS_CONTROL_REQUEST_HEADERS) {
            h.insert(header::ACCESS_CONTROL_ALLOW_HEADERS, asked.clone());
        }
    }
    Some(r)
}

/// `Resource#to_headers` of a public resource.
fn cors_headers(h: &mut HeaderMap) {
    h.insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, HeaderValue::from_static("*"));
    h.insert(header::ACCESS_CONTROL_ALLOW_METHODS, HeaderValue::from_static(METHODS));
    h.insert(header::ACCESS_CONTROL_EXPOSE_HEADERS, HeaderValue::from_static(""));
    h.insert(header::ACCESS_CONTROL_MAX_AGE, HeaderValue::from_static("7200"));
}

/// `Rack::Cors#call` after the application: with an `Origin` on a resource path, its headers under the answer's own;
/// on a resource path, `Origin` appended to `Vary` whether or not the request had one.
pub fn cors(r: &mut Response, path: &str, has_origin: bool) {
    if !resource(path) {
        return;
    }
    let h = r.headers_mut();
    if has_origin {
        let mut add = HeaderMap::new();
        cors_headers(&mut add);
        for (k, v) in add.iter() {
            if !h.contains_key(k) {
                h.insert(k.clone(), v.clone());
            }
        }
    }
    let mut names: Vec<String> = h
        .get_all(header::VARY)
        .iter()
        .filter_map(|v| v.to_str().ok())
        .flat_map(|v| v.split(',').map(|x| x.trim().to_string()).collect::<Vec<_>>())
        .filter(|x| !x.is_empty())
        .collect();
    if !names.iter().any(|x| x == "Origin") {
        names.push("Origin".into());
    }
    if let Ok(v) = HeaderValue::from_str(&names.join(", ")) {
        h.insert(header::VARY, v);
    }
}

fn opaque(n: usize) -> String {
    use base64::engine::general_purpose::URL_SAFE_NO_PAD;
    use base64::Engine;
    let mut b = vec![0u8; n];
    getrandom::fill(&mut b).expect("random");
    URL_SAFE_NO_PAD.encode(b)
}

/// Doorkeeper's `resource_owner_from_credentials` (config/initializers/doorkeeper.rb) calls `warden.logout(:user)`,
/// which resets the session: the cookie store writes it back. config/initializers/session_store.rb: key
/// `_homeland_session`, `expire_after: 90 days`; Rails' cookie defaults: path `/`, HttpOnly, SameSite=Lax. The port
/// keeps no session, so the value is an opaque token that stands for an empty session.
pub fn session_cookie(r: &mut Response) {
    let exp = (chrono::Utc::now() + chrono::Duration::days(90)).format("%a, %d %b %Y %H:%M:%S GMT");
    let v = format!("_homeland_session={}; path=/; expires={exp}; httponly; samesite=lax", opaque(48));
    if let Ok(v) = HeaderValue::from_str(&v) {
        r.headers_mut().append(header::SET_COOKIE, v);
    }
}

/// ApplicationController's `before_action`: `cookies.signed[:user_id] = current_user.try(:id)`, a session cookie
/// (no expiry) with Rails' defaults. Signed nil for an anonymous visitor; the port signs nothing, so the value is opaque.
pub fn user_id_cookie(r: &mut Response) {
    let v = format!("user_id={}; path=/; samesite=lax", opaque(24));
    if let Ok(v) = HeaderValue::from_str(&v) {
        r.headers_mut().append(header::SET_COOKIE, v);
    }
}
