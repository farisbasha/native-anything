//! The Rails behaviours every endpoint leans on: the error classes the API controllers rescue, ActiveModel's type
//! casts, ActiveSupport's JSON (times with three digits, `& < >` escaped), and `json.cache!` fragments that live as long
//! as the record's `updated_at`.

use serde::Serialize;
use serde_json::{Map, Value};
use std::collections::HashMap;
use std::io;
use std::sync::Mutex;

pub type Row = Map<String, Value>;

/// The exceptions an action ends with, and what `Api::V3::ApplicationController` makes of them.
#[derive(Debug)]
pub enum E {
    /// `doorkeeper_authorize!`: 401 with the reason in `WWW-Authenticate`
    Unauthorized(String),
    /// `ActionController::ParameterMissing`: 400 `ParameterInvalid`
    ParamMissing(String),
    /// `ActiveRecord::RecordInvalid`: 400 `RecordInvalid`
    RecordInvalid(String),
    /// `AccessDenied` (CanCan): 403
    AccessDenied(String),
    /// `ActiveRecord::RecordNotFound`: 404 `ResourceNotFound`
    NotFound,
    /// a body that does not parse: the 400 page
    BadRequest,
    /// anything the original does not rescue: the 500 page
    Server(String),
}

impl From<sqlx_core::error::Error> for E {
    fn from(e: sqlx_core::error::Error) -> Self {
        E::Server(format!("database: {e}"))
    }
}

pub type R<T> = Result<T, E>;

pub fn parameter_missing(name: &str) -> E {
    E::ParamMissing(format!("param is missing or the value is empty or invalid: {name}"))
}

/// Ruby's `Float#to_s` for the floats a JSON body can carry.
fn float_s(f: f64) -> String {
    if f.fract() == 0.0 && f.abs() < 1e16 { format!("{f:.1}") } else { format!("{f}") }
}

fn num_s(n: &serde_json::Number) -> String {
    if n.is_i64() || n.is_u64() { n.to_string() } else { float_s(n.as_f64().unwrap_or(0.0)) }
}

/// Ruby's `inspect` for JSON values (a String column that receives an Array or a Hash).
pub fn inspect(v: &Value) -> String {
    match v {
        Value::Null => "nil".into(),
        Value::String(s) => serde_json::to_string(s).unwrap_or_default(),
        Value::Number(n) => num_s(n),
        Value::Bool(b) => b.to_string(),
        Value::Array(a) => format!("[{}]", a.iter().map(inspect).collect::<Vec<_>>().join(", ")),
        Value::Object(o) => format!(
            "{{{}}}",
            o.iter().map(|(k, x)| format!("{} => {}", serde_json::to_string(k).unwrap_or_default(), inspect(x))).collect::<Vec<_>>().join(", ")
        ),
    }
}

/// `ActiveModel::Type::String#cast`.
pub fn cast_string(v: Option<&Value>) -> Option<String> {
    match v {
        None | Some(Value::Null) => None,
        Some(Value::String(s)) => Some(s.clone()),
        Some(Value::Bool(true)) => Some("t".into()),
        Some(Value::Bool(false)) => Some("f".into()),
        Some(Value::Number(n)) => Some(num_s(n)),
        Some(other) => Some(inspect(other)),
    }
}

fn leading_int(s: &str, underscores: bool) -> Option<i64> {
    let t = s.trim_start();
    let b = t.as_bytes();
    let mut i = 0;
    if i < b.len() && (b[i] == b'+' || b[i] == b'-') {
        i += 1;
    }
    let start = i;
    while i < b.len() && (b[i].is_ascii_digit() || (underscores && b[i] == b'_' && i > start)) {
        i += 1;
    }
    if i == start {
        return None;
    }
    t[..i].replace('_', "").parse::<i64>().ok().or_else(|| t[..i].replace('_', "").parse::<f64>().ok().map(|f| f as i64))
}

/// `ActiveModel::Type::Integer#cast`: `"abc"` is 0, a blank string is nil, an Array or a Hash is nil.
pub fn cast_int(v: Option<&Value>) -> Option<i64> {
    match v {
        None | Some(Value::Null) => None,
        Some(Value::Bool(b)) => Some(*b as i64),
        Some(Value::Number(n)) => n.as_i64().or_else(|| n.as_f64().map(|f| f.trunc() as i64)),
        Some(Value::String(s)) => {
            if s.trim().is_empty() {
                None
            } else {
                Some(leading_int(s, false).unwrap_or(0))
            }
        }
        _ => None,
    }
}

/// `params[name].to_i`: an Array or a Hash has no `to_i` (NoMethodError, a 500).
pub fn to_i(v: Option<&Value>) -> R<i64> {
    match v {
        Some(Value::Number(n)) => Ok(n.as_i64().unwrap_or_else(|| n.as_f64().map(|f| f.trunc() as i64).unwrap_or(0))),
        Some(Value::String(s)) => Ok(leading_int(s, true).unwrap_or(0)),
        None | Some(Value::Null) | Some(Value::Bool(_)) => Ok(0),
        _ => Err(E::Server("undefined method to_i".into())),
    }
}

/// `find(id)`: the cast id, or nothing when it cannot match an `integer` column.
pub fn find_id(v: Option<&Value>) -> Option<i64> {
    cast_int(v).filter(|n| *n <= 2_147_483_647 && *n >= -2_147_483_648)
}

/// `.offset(x).limit(y)` with Arel's casts; a negative value is a database error (500). `None` limit is `all`.
pub fn page_of(offset: Option<&Value>, limit: Option<&Value>) -> R<(i64, Option<i64>)> {
    let o = cast_int(offset);
    let l = cast_int(limit);
    if o.is_some_and(|x| x < 0) || l.is_some_and(|x| x < 0) {
        return Err(E::Server("negative OFFSET or LIMIT".into()));
    }
    Ok((o.unwrap_or(0), l))
}

/// ActiveSupport JSON time: UTC, three digits (cut), `Z`. The input is a `timestamp` as `db::row` writes it.
pub fn json_time(t: Option<&Value>) -> Value {
    match t.and_then(|v| v.as_str()) {
        Some(s) if s.len() >= 19 => {
            let frac: String = s.get(20..).unwrap_or("").chars().chain("000".chars()).take(3).collect();
            Value::String(format!("{}T{}.{}Z", &s[..10], &s[11..19], frac))
        }
        Some(s) => Value::String(s.to_string()),
        None => Value::Null,
    }
}

/// The cache version of a record: `updated_at` with microseconds, digits only.
pub fn cache_version(t: Option<&Value>) -> String {
    match t.and_then(|v| v.as_str()) {
        Some(s) if s.len() >= 19 => {
            let frac: String = s.get(20..).unwrap_or("").chars().chain("000000".chars()).take(6).collect();
            format!("{}{}{}", s[..10].replace('-', ""), s[11..19].replace(':', ""), frac)
        }
        _ => String::new(),
    }
}

/// `json.cache! [name, record, flags]`: an entry is used again while the record's `updated_at` is unchanged, even when a
/// counter column changed without touching it. The original keeps the entries in Redis; the port in memory (the rig
/// restarts the port when it empties the original's Redis).
static FRAGMENTS: Mutex<Option<HashMap<String, (String, Value)>>> = Mutex::new(None);

pub fn fragment_get(name: &str, id: i64, flags: &str, updated_at: Option<&Value>) -> (String, Option<Value>) {
    let key = format!("{name}/{id}/{flags}");
    let version = cache_version(updated_at);
    let g = FRAGMENTS.lock().expect("fragments");
    let hit = g.as_ref().and_then(|m| m.get(&key)).filter(|(v, _)| *v == version).map(|(_, x)| x.clone());
    (version, hit)
}

pub fn fragment_put(name: &str, id: i64, flags: &str, version: String, value: &Value) {
    let mut g = FRAGMENTS.lock().expect("fragments");
    g.get_or_insert_with(HashMap::new).insert(format!("{name}/{id}/{flags}"), (version, value.clone()));
}

/// ActiveSupport's JSON encoding: `&`, `<`, `>` and the two line separators as `\uXXXX`.
struct RailsFormatter;

impl serde_json::ser::Formatter for RailsFormatter {
    fn write_string_fragment<W: ?Sized + io::Write>(&mut self, w: &mut W, fragment: &str) -> io::Result<()> {
        for c in fragment.chars() {
            match c {
                '&' | '<' | '>' | '\u{2028}' | '\u{2029}' => write!(w, "\\u{:04x}", c as u32)?,
                _ => {
                    let mut buf = [0u8; 4];
                    w.write_all(c.encode_utf8(&mut buf).as_bytes())?;
                }
            }
        }
        Ok(())
    }
}

pub fn rails_json(v: &Value) -> Vec<u8> {
    let mut out = Vec::new();
    let mut ser = serde_json::Serializer::with_formatter(&mut out, RailsFormatter);
    v.serialize(&mut ser).expect("serialize");
    out
}

/// Row accessors.
pub fn gi(r: &Row, k: &str) -> Option<i64> {
    r.get(k).and_then(|v| v.as_i64())
}
pub fn gs(r: &Row, k: &str) -> Option<String> {
    r.get(k).and_then(|v| v.as_str()).map(|s| s.to_string())
}
pub fn is_null(r: &Row, k: &str) -> bool {
    r.get(k).is_none_or(|v| v.is_null())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn casts() {
        assert_eq!(cast_int(Some(&json!("abc"))), Some(0));
        assert_eq!(cast_int(Some(&json!(" "))), None);
        assert_eq!(cast_int(Some(&json!("12x"))), Some(12));
        assert_eq!(to_i(Some(&json!("1_000"))).ok(), Some(1000));
        assert!(to_i(Some(&json!([1]))).is_err());
        assert_eq!(cast_string(Some(&json!(["a", 1]))), Some(r#"["a", 1]"#.into()));
    }

    #[test]
    fn times() {
        assert_eq!(json_time(Some(&json!("2026-12-01 10:00:00.123456"))), json!("2026-12-01T10:00:00.123Z"));
        assert_eq!(cache_version(Some(&json!("2026-12-01 10:00:00.1"))), "20261201100000100000");
        assert_eq!(String::from_utf8(rails_json(&json!({"a": "<é&>"}))).unwrap(), r#"{"a":"<é&>"}"#);
    }
}
