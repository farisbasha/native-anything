//! Request loading with the semantics the original gets from webargs 5.5 and marshmallow 2.21 (strict schemas):
//!
//! - the body is read only when its mimetype is JSON; JSON that does not parse (or is not UTF-8) is a 400 page, an empty
//!   body counts as missing
//! - the envelope key (`user`, `article`, `comment`) is read by a `pre_load` hook with plain indexing, so anything that
//!   is not an object holding an object under that key is an unhandled exception (500)
//! - a field of the wrong type, `null`, or an invalid email, URL or datetime is a `ValidationError`: the 422 page
//! - unknown keys and `dump_only` fields are ignored
//!
//! Every check below is the original library's, read in the pinned versions (marshmallow/fields.py, validate.py,
//! utils.py, webargs/core.py, flaskparser.py); the FastAPI port of the same original (examples/api-flask-to-fastapi)
//! made the same decisions and was proven on the same corpus.

use crate::errors::{fail, Fail, R};
use crate::py::{int_value, IntErr, PyInt};
use axum::http::HeaderMap;
use chrono::{NaiveDate, NaiveDateTime};
use regex::Regex;
use serde_json::{Map, Value};
use std::sync::LazyLock;

/// A marshmallow `ValidationError`: collected, then the 422 page.
pub struct Invalid;

/// webargs `is_json`: `application/json` or `application/*+json`, parameters dropped, case-insensitive.
fn is_json(headers: &HeaderMap) -> bool {
    let ct = headers.get("content-type").map(|v| String::from_utf8_lossy(v.as_bytes()).into_owned()).unwrap_or_default();
    let mime = ct.split(';').next().unwrap_or("").trim().to_ascii_lowercase();
    mime == "application/json" || (mime.starts_with("application/") && mime.ends_with("+json"))
}

/// `FlaskParser.parse_json`: `None` is webargs' `missing`.
pub fn json_body(headers: &HeaderMap, raw: &[u8]) -> R<Option<Value>> {
    if !is_json(headers) || raw.is_empty() {
        return Ok(None);
    }
    let Ok(text) = std::str::from_utf8(raw) else { return fail(400) };
    match serde_json::from_str::<Value>(text) {
        Ok(v) => Ok(Some(v)),
        Err(_) => fail(400),
    }
}

/// The schema's `pre_load` hook: `data = data[key]`, then `.get(...)` on it. Anything else is an exception (500).
pub fn envelope(headers: &HeaderMap, raw: &[u8], key: &str) -> R<Map<String, Value>> {
    match json_body(headers, raw)? {
        Some(Value::Object(mut m)) => match m.remove(key) {
            Some(Value::Object(inner)) => Ok(inner),
            _ => fail(500),
        },
        _ => fail(500),
    }
}

/// A `Nested` field inside the envelope (`user`, `article`, `comment` themselves, an article's `author`): `null` is a
/// validation error; any other value fails in the nested schema's `pre_load` or later as an unexpected keyword: 500.
pub fn nested(data: &Map<String, Value>, key: &str, errors: &mut bool) -> R<()> {
    match data.get(key) {
        None => Ok(()),
        Some(Value::Null) => {
            *errors = true;
            Ok(())
        }
        Some(_) => fail(500),
    }
}

/// marshmallow `Str`: only a `str`; `null` is "Field may not be null".
pub fn f_str(v: &Value) -> Result<String, Invalid> {
    match v {
        Value::String(s) => Ok(s.clone()),
        _ => Err(Invalid),
    }
}

/// marshmallow `Integer`: `int(value)`. A value beyond 64 bits passes here and fails in SQLite (the caller's 500).
pub fn f_int(v: &Value) -> Result<PyInt, Invalid> {
    match v {
        Value::Null => Err(Invalid),
        _ => int_value(v).map_err(|_: IntErr| Invalid),
    }
}

/// `List(Str())`: a JSON array of strings.
pub fn f_str_list(v: &Value) -> Result<Vec<String>, Invalid> {
    match v {
        Value::Array(items) => items.iter().map(f_str).collect(),
        _ => Err(Invalid),
    }
}

static EMAIL_USER: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(concat!(
        r#"(?i)(?:^[-!#$%&'*+/=?^`{}|~\w]+(?:\.[-!#$%&'*+/=?^`{}|~\w]+)*\z"#,
        r#"|^"(?:[\x01-\x08\x0b\x0c\x0e-\x1f!#-\[\]-\x7f]|\\[\x01-\x09\x0b\x0c\x0e-\x7f])*"\z)"#,
    ))
    .expect("email user regex")
});
static EMAIL_DOMAIN: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(concat!(
        r"(?i)^(?:(?:[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?\.)+(?:[A-Z]{2,6}|[A-Z0-9-]{2,})\z",
        r"|^\[(?:25[0-5]|2[0-4]\d|[0-1]?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|[0-1]?\d?\d)){3}\]\z)",
    ))
    .expect("email domain regex")
});

/// marshmallow 2 `validate.Email` (`DOMAIN_WHITELIST = ('localhost',)`). A domain that fails the pattern is retried
/// after Python's `idna` codec; this port retries only ASCII domains, so a non-ASCII domain is refused (not covered).
pub fn f_email(v: &Value) -> Result<String, Invalid> {
    let s = f_str(v)?;
    let Some((user, domain)) = s.rsplit_once('@') else { return Err(Invalid) };
    if !EMAIL_USER.is_match(user) {
        return Err(Invalid);
    }
    if domain != "localhost" && !EMAIL_DOMAIN.is_match(domain) {
        return Err(Invalid);
    }
    Ok(s)
}

static URL: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(concat!(
        r"(?i)^(?:[a-z0-9\.\-\+]*)://",
        r"(?:[^:@]+?(:[^:@]*?)?@|)",
        r"(?:(?:[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?\.)+",
        r"(?:[A-Z]{2,6}\.?|[A-Z0-9-]{2,}\.?)|",
        r"localhost|",
        r"\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}|",
        r"\[?[A-F0-9]*:[A-F0-9:]+\]?)",
        r"(?::\d+)?",
        r"(?:/?|[/?]\S+)\z",
    ))
    .expect("url regex")
});

/// marshmallow 2 `validate.URL(relative=False)`, schemes http, https, ftp, ftps.
pub fn f_url(v: &Value) -> Result<String, Invalid> {
    let s = f_str(v)?;
    if s.is_empty() {
        return Err(Invalid);
    }
    if let Some(i) = s.find("://") {
        if !["http", "https", "ftp", "ftps"].contains(&s[..i].to_lowercase().as_str()) {
            return Err(Invalid);
        }
    }
    if !URL.is_match(&s) {
        return Err(Invalid);
    }
    Ok(s)
}

static ISO: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(concat!(
        r"^\d{4}-\d{1,2}-\d{1,2}[T ]\d{1,2}:\d{1,2}",
        r"(?::\d{1,2}(?:\.\d{1,6}\d{0,6})?)?",
        r"(?:Z|[+-]\d{2}(?::?\d{2})?)?\n?\z",
    ))
    .expect("iso regex")
});
static STRPTIME_S: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)^(\d\d\d\d)-(1[0-2]|0[1-9]|[1-9])-(3[01]|[12]\d|0[1-9]|[1-9]| [1-9])T(2[0-3]|[0-1]\d|\d):([0-5]\d|\d):(6[0-1]|[0-5]\d|\d)\z").expect("strptime")
});
static STRPTIME_F: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)^(\d\d\d\d)-(1[0-2]|0[1-9]|[1-9])-(3[01]|[12]\d|0[1-9]|[1-9]| [1-9])T(2[0-3]|[0-1]\d|\d):([0-5]\d|\d):(6[0-1]|[0-5]\d|\d)\.([0-9]{1,6})\z").expect("strptime f")
});

fn first_chars(s: &str, n: usize) -> &str {
    match s.char_indices().nth(n) {
        Some((i, _)) => &s[..i],
        None => s,
    }
}

/// marshmallow 2 `DateTime` load without dateutil (`utils.from_iso`): the ISO pattern, then `strptime` on the first
/// 19 characters, or on the first 26 after cutting the fraction at its last digit. The offset is dropped.
pub fn f_datetime(v: &Value) -> Result<NaiveDateTime, Invalid> {
    let Value::String(s) = v else { return Err(Invalid) };
    if s.is_empty() || !ISO.is_match(s) {
        return Err(Invalid);
    }
    let (re, text): (&Regex, String) = if s.contains('.') {
        let parts: Vec<&str> = s.split('.').collect();
        if parts.len() != 2 {
            return Err(Invalid);
        }
        let ms: String = parts[1].chars().take_while(|c| c.is_ascii_digit()).collect();
        (&STRPTIME_F, first_chars(&format!("{}.{}", parts[0], ms), 26).to_string())
    } else {
        (&STRPTIME_S, first_chars(s, 19).to_string())
    };
    let c = re.captures(&text).ok_or(Invalid)?;
    let n = |i: usize| c.get(i).map(|m| m.as_str().trim().parse::<u32>().unwrap_or(0)).unwrap_or(0);
    let micro = c.get(7).map(|m| format!("{:0<6}", m.as_str()).parse::<u32>().unwrap_or(0)).unwrap_or(0);
    NaiveDate::from_ymd_opt(n(1) as i32, n(2), n(3)).and_then(|d| d.and_hms_micro_opt(n(4), n(5), n(6), micro)).ok_or(Invalid)
}

/// One loaded field: the JSON key, the attribute it loads into, and its type.
#[derive(Clone, Copy)]
pub enum Kind {
    Str,
    Email,
    Url,
    DateTime,
    Int,
    StrList,
}

#[derive(Clone, Debug)]
pub enum Loaded {
    Str(String),
    DateTime(NaiveDateTime),
    Int(PyInt),
    StrList(Vec<String>),
}

/// `schema.load(data)` for the keys of `spec` that are present. `errors` turns true on a `ValidationError`.
pub fn load(data: &Map<String, Value>, spec: &[(&str, &'static str, Kind)], errors: &mut bool) -> Vec<(&'static str, Loaded)> {
    let mut out = Vec::new();
    for (key, attr, kind) in spec {
        let Some(v) = data.get(*key) else { continue };
        let r = match kind {
            Kind::Str => f_str(v).map(Loaded::Str),
            Kind::Email => f_email(v).map(Loaded::Str),
            Kind::Url => f_url(v).map(Loaded::Str),
            Kind::DateTime => f_datetime(v).map(Loaded::DateTime),
            Kind::Int => f_int(v).map(Loaded::Int),
            Kind::StrList => f_str_list(v).map(Loaded::StrList),
        };
        match r {
            Ok(l) => out.push((*attr, l)),
            Err(Invalid) => *errors = true,
        }
    }
    out
}

pub fn invalid() -> Fail {
    Fail(crate::errors::page(422))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn emails() {
        assert!(f_email(&json!("ann_r1@flow.test")).is_ok());
        assert!(f_email(&json!("a@localhost")).is_ok());
        assert!(f_email(&json!("not-an-email")).is_err());
        assert!(f_email(&json!("a@b")).is_err());
        assert!(f_email(&json!(12)).is_err());
    }

    #[test]
    fn urls() {
        assert!(f_url(&json!("https://example.com/a.png")).is_ok());
        assert!(f_url(&json!("not a url")).is_err());
        assert!(f_url(&json!("javascript://x.com")).is_err());
    }

    #[test]
    fn datetimes() {
        assert!(f_datetime(&json!("2020-01-02T03:04:05Z")).is_ok());
        assert!(f_datetime(&json!("2020-01-02T03:04:05.123+01:00")).is_ok());
        assert!(f_datetime(&json!("2020-01-02 03:04:05")).is_err());
        assert!(f_datetime(&json!("2020-02-30T03:04:05")).is_err());
        assert!(f_datetime(&json!("1.2.3")).is_err());
    }
}
