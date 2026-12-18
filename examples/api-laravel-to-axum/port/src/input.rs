//! `$request->input()` as Laravel builds it before any controller runs: the body (JSON when the content type says so,
//! otherwise a form) merged over the query string, then the global middleware `TrimStrings` and
//! `ConvertEmptyStringsToNull` on every string, recursively. A body that does not parse is simply no input.

use axum::http::{HeaderMap, Method};
use serde_json::{Map, Value};

/// `Request::isJson()`: the content type contains `/json` or `+json`.
pub fn is_json(headers: &HeaderMap) -> bool {
    let ct = headers.get("content-type").map(|v| String::from_utf8_lossy(v.as_bytes()).into_owned()).unwrap_or_default();
    ct.contains("/json") || ct.contains("+json")
}

fn urldecode(s: &str) -> String {
    let s = s.replace('+', " ");
    String::from_utf8_lossy(&percent_encoding::percent_decode_str(&s).collect::<Vec<u8>>()).into_owned()
}

/// PHP's `parse_str` (query strings and form bodies): `a[b][]=c` nests; in the top-level name `.` and ` ` become `_`.
pub fn parse_str(s: &str) -> Map<String, Value> {
    let mut out = Map::new();
    for pair in s.split('&').filter(|p| !p.is_empty()) {
        let (k, v) = pair.split_once('=').unwrap_or((pair, ""));
        let key = urldecode(k);
        let val = Value::String(urldecode(v));
        let key = key.trim_start_matches(' ');
        if key.is_empty() {
            continue;
        }
        let (base, rest) = match key.find('[') {
            Some(i) if key[i..].contains(']') => (&key[..i], &key[i..]),
            _ => (key, ""),
        };
        let base: String = base.chars().map(|c| if c == '.' || c == ' ' { '_' } else { c }).collect();
        let mut segs: Vec<String> = Vec::new();
        let mut r = rest;
        while let Some(stripped) = r.strip_prefix('[') {
            let Some(end) = stripped.find(']') else { break };
            segs.push(stripped[..end].to_string());
            r = &stripped[end + 1..];
        }
        insert(&mut out, &base, &segs, val);
    }
    out
}

fn insert(map: &mut Map<String, Value>, key: &str, segs: &[String], val: Value) {
    if segs.is_empty() {
        map.insert(key.to_string(), val);
        return;
    }
    let entry = map.entry(key.to_string()).or_insert_with(|| Value::Object(Map::new()));
    if !entry.is_object() {
        *entry = Value::Object(Map::new());
    }
    let inner = entry.as_object_mut().expect("object");
    let next = if segs[0].is_empty() { next_index(inner) } else { segs[0].clone() };
    insert(inner, &next, &segs[1..], val);
}

fn next_index(m: &Map<String, Value>) -> String {
    m.keys().filter_map(|k| k.parse::<i64>().ok()).max().map(|n| n + 1).unwrap_or(0).to_string()
}

/// `json_decode($content, true)` cast to an array: `null` and invalid JSON are empty, a scalar is `[0 => scalar]`.
fn json_input(raw: &[u8]) -> Map<String, Value> {
    match std::str::from_utf8(raw).ok().and_then(|s| serde_json::from_str::<Value>(s).ok()) {
        Some(Value::Object(m)) => m,
        Some(Value::Array(a)) => a.into_iter().enumerate().map(|(i, v)| (i.to_string(), v)).collect(),
        Some(Value::Null) | None => Map::new(),
        Some(scalar) => {
            let mut m = Map::new();
            m.insert("0".into(), scalar);
            m
        }
    }
}

fn is_space(c: char) -> bool {
    c.is_whitespace() || c == '\u{feff}'
}

/// `TrimStrings` (the top-level `password`, `current_password` and `password_confirmation` keys are kept as sent;
/// nested keys are dotted, so `user.password` is trimmed) and `ConvertEmptyStringsToNull`.
fn clean(v: Value, key: &str) -> Value {
    match v {
        Value::String(s) => {
            let t = if ["current_password", "password", "password_confirmation"].contains(&key) {
                s
            } else {
                s.trim_matches(is_space).to_string()
            };
            if t.is_empty() { Value::Null } else { Value::String(t) }
        }
        Value::Object(m) => Value::Object(m.into_iter().map(|(k, x)| { let full = if key.is_empty() { k.clone() } else { format!("{key}.{k}") }; let c = clean(x, &full); (k, c) }).collect()),
        Value::Array(a) => Value::Array(a.into_iter().enumerate().map(|(i, x)| clean(x, &if key.is_empty() { i.to_string() } else { format!("{key}.{i}") })).collect()),
        other => other,
    }
}

fn clean_map(m: Map<String, Value>) -> Map<String, Value> {
    match clean(Value::Object(m), "") {
        Value::Object(m) => m,
        _ => Map::new(),
    }
}

/// The request's input: the body source (`json()`, the form, or the query for GET) with the query's keys added
/// where the body lacks them.
pub fn input(method: &Method, headers: &HeaderMap, query: Option<&str>, raw: &[u8]) -> Map<String, Value> {
    let query = clean_map(parse_str(query.unwrap_or("")));
    let body = if is_json(headers) {
        clean_map(json_input(raw))
    } else if method == Method::GET || method == Method::HEAD {
        query.clone()
    } else {
        let ct = headers.get("content-type").map(|v| String::from_utf8_lossy(v.as_bytes()).to_lowercase()).unwrap_or_default();
        if ct.starts_with("application/x-www-form-urlencoded") { clean_map(parse_str(&String::from_utf8_lossy(raw))) } else { Map::new() }
    };
    let mut out = body;
    for (k, v) in query {
        out.entry(k).or_insert(v);
    }
    out
}

/// `Arr::wrap($this->input('user'))`: `null` is empty, an array stays, a scalar is `[0 => scalar]`.
pub fn wrap(v: Option<&Value>) -> Value {
    match v {
        None | Some(Value::Null) => Value::Object(Map::new()),
        Some(Value::Object(m)) => Value::Object(m.clone()),
        Some(Value::Array(a)) => Value::Object(a.iter().enumerate().map(|(i, x)| (i.to_string(), x.clone())).collect()),
        Some(scalar) => {
            let mut m = Map::new();
            m.insert("0".into(), scalar.clone());
            Value::Object(m)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn forms() {
        let m = parse_str("user[username]=zz&user[email]=zz%40x.io&a.b=1");
        assert_eq!(m["user"]["username"], "zz");
        assert_eq!(m["user"]["email"], "zz@x.io");
        assert_eq!(m["a_b"], "1");
    }

    #[test]
    fn cleaning() {
        let m = clean_map(serde_json::from_str(r#"{"user":{"username":"  a ","password":" p ","bio":""},"password":" q "}"#).unwrap());
        assert_eq!(m["user"]["username"], "a");
        assert_eq!(m["user"]["password"], "p");
        assert_eq!(m["user"]["bio"], Value::Null);
        assert_eq!(m["password"], " q ");
    }
}
