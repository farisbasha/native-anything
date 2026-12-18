//! The headers the original's framework adds to every answer, as Laravel 9.17 and its lock file configure them.
//!
//! - `Illuminate\Http\Middleware\HandleCors` (global middleware in app/Http/Kernel.php) with fruitcake/php-cors 1.2.0
//!   and config/cors.php: paths `api/*` and `sanctum/csrf-cookie`, every origin and method, the headers
//!   `Content-Type, X-Requested-With, Authorization`, `max_age` 864000, `supports_credentials` true. With
//!   credentials, php-cors never sends `*`: it echoes a request's `Origin` and always adds `Vary: Origin`.
//! - Symfony's `ResponseHeaderBag`: an answer without `Cache-Control` gets `no-cache, private`.
//!
//! Rules headers.01 and headers.02 of packs/laravel-to-axum.

use axum::http::{header, HeaderMap, HeaderValue};
use axum::response::Response;

/// `HandleCors::hasMatchingPath`: `$request->is('api/*')` or `is('sanctum/csrf-cookie')` on the trimmed path.
pub fn matches(path: &str) -> bool {
    (path.starts_with("/api/") && path.len() > "/api/".len()) || path == "/sanctum/csrf-cookie"
}

/// `CorsService::varyHeader`: append unless the exact name is already in the `", "`-separated list.
pub fn vary(h: &mut HeaderMap, name: &str) {
    let cur = h.get(header::VARY).and_then(|v| v.to_str().ok()).map(str::to_string);
    let next = match cur {
        None => name.to_string(),
        Some(c) if c.split(", ").any(|x| x == name) => return,
        Some(c) => format!("{c}, {name}"),
    };
    if let Ok(v) = HeaderValue::from_str(&next) {
        h.insert(header::VARY, v);
    }
}

/// `configureAllowedOrigin` for every origin with credentials: echo the `Origin` (when there is one), `Vary: Origin`.
/// Returns whether `Access-Control-Allow-Origin` was set.
fn allowed_origin(h: &mut HeaderMap, origin: Option<&HeaderValue>) -> bool {
    let set = match origin {
        Some(o) => {
            h.insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, o.clone());
            true
        }
        None => false,
    };
    vary(h, "Origin");
    set
}

/// `addActualRequestHeaders`: the origin, then `Access-Control-Allow-Credentials` (no exposed headers configured).
pub fn actual(r: &mut Response, origin: Option<&HeaderValue>) {
    let h = r.headers_mut();
    if allowed_origin(h, origin) {
        h.insert(header::ACCESS_CONTROL_ALLOW_CREDENTIALS, HeaderValue::from_static("true"));
    }
}

/// `handlePreflightRequest` (204) + `addPreflightRequestHeaders`, then HandleCors' own
/// `varyHeader('Access-Control-Request-Method')`.
pub fn preflight(r: &mut Response, origin: Option<&HeaderValue>, asked: Option<&HeaderValue>) {
    let h = r.headers_mut();
    if allowed_origin(h, origin) {
        h.insert(header::ACCESS_CONTROL_ALLOW_CREDENTIALS, HeaderValue::from_static("true"));
        // allowed_methods ['*']: the requested method, upper-cased
        let m = asked.and_then(|v| v.to_str().ok()).unwrap_or("").to_uppercase();
        vary(h, "Access-Control-Request-Method");
        if let Ok(v) = HeaderValue::from_str(&m) {
            h.insert(header::ACCESS_CONTROL_ALLOW_METHODS, v);
        }
        h.insert(header::ACCESS_CONTROL_ALLOW_HEADERS, HeaderValue::from_static("Content-Type, X-Requested-With, Authorization"));
        h.insert(header::ACCESS_CONTROL_MAX_AGE, HeaderValue::from_static("864000"));
    }
    vary(h, "Access-Control-Request-Method");
}

/// `ResponseHeaderBag::computeCacheControlValue` with no cache header set by the application.
pub fn symfony_cache_control(r: &mut Response) {
    r.headers_mut().entry(header::CACHE_CONTROL).or_insert(HeaderValue::from_static("no-cache, private"));
}
