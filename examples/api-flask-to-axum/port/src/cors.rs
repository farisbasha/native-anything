//! flask-cors as the original configures it (conduit/app.py: `cors.init_app(blueprint, origins=CORS_ORIGIN_WHITELIST)`
//! on the user, profile and articles blueprints; conduit/settings.py holds the list). Defaults it keeps:
//! `always_send=True`, `vary_header=True`, `supports_credentials=False`, `allow_headers="*"`, no `expose_headers`,
//! no `max_age`, methods `DELETE, GET, HEAD, OPTIONS, PATCH, POST, PUT`. Rule `headers.01` of packs/flask-to-axum.
//!
//! tower-http's `CorsLayer` is not used: it sends nothing when the request has no `Origin`, and flask-cors does.

use axum::http::{header, HeaderValue};
use axum::response::Response;

/// `Config.CORS_ORIGIN_WHITELIST` of the original, in its order.
const WHITELIST: &[&str] = &[
    "http://0.0.0.0:4100",
    "http://localhost:4100",
    "http://0.0.0.0:8000",
    "http://localhost:8000",
    "http://0.0.0.0:4200",
    "http://localhost:4200",
    "http://0.0.0.0:4000",
    "http://localhost:4000",
];

const METHODS: &str = "DELETE, GET, HEAD, OPTIONS, PATCH, POST, PUT";

/// `get_cors_origins`: a request `Origin` that matches the list (case-insensitive) is echoed, one that does not match
/// gets no CORS headers at all. Without an `Origin`, `always_send` returns every literal origin sorted, and
/// `set_cors_headers` copies them with `MultiDict.items()`, which yields the first value only: the smallest origin.
fn origin_to_send(origin: Option<&str>) -> Option<String> {
    match origin {
        Some(o) => WHITELIST.iter().any(|w| w.eq_ignore_ascii_case(o)).then(|| o.to_string()),
        None => WHITELIST.iter().min().map(|o| o.to_string()),
    }
}

/// `get_cors_headers` + `set_cors_headers` for one answer. `preflight` is the upper-cased
/// `Access-Control-Request-Method` of an OPTIONS request, `asked` its `Access-Control-Request-Headers`.
pub fn apply(r: &mut Response, origin: Option<&str>, preflight: Option<&str>, asked: Option<&str>) {
    let Some(allow) = origin_to_send(origin) else { return };
    let h = r.headers_mut();
    if let Ok(v) = HeaderValue::from_str(&allow) {
        h.append(header::ACCESS_CONTROL_ALLOW_ORIGIN, v);
    }
    if let Some(m) = preflight {
        // `acl_request_method in methods` tests a substring of the serialised list, as flask-cors does.
        if !m.is_empty() && METHODS.contains(m) {
            // allow_headers "*" matches every requested header; flask-cors sends them sorted, as typed.
            if let Some(a) = asked {
                let mut names: Vec<&str> = a.split(',').map(str::trim).filter(|x| !x.is_empty()).collect();
                names.sort_unstable();
                if !names.is_empty() {
                    if let Ok(v) = HeaderValue::from_str(&names.join(", ")) {
                        h.append(header::ACCESS_CONTROL_ALLOW_HEADERS, v);
                    }
                }
            }
            h.append(header::ACCESS_CONTROL_ALLOW_METHODS, HeaderValue::from_static(METHODS));
        }
    }
    // `vary_header`: more than one literal origin, so the answer depends on the request's Origin.
    h.append(header::VARY, HeaderValue::from_static("Origin"));
}
