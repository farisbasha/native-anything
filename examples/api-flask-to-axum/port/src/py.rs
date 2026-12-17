//! Python semantics the original's libraries rely on: `int()`, `str.split()`, `bytes.decode('utf-8')` error texts,
//! `binascii.a2b_base64` (non-strict), Werkzeug's query parsing, and naive UTC datetimes as SQLAlchemy stores them in
//! SQLite and marshmallow 2 prints them.

use chrono::{NaiveDateTime, Timelike, Utc};
use serde_json::Value;

/// Python's `str.isspace()` for the characters a request can carry.
pub fn is_space(c: char) -> bool {
    matches!(c, '\t' | '\n' | '\x0b' | '\x0c' | '\r' | '\x1c'..='\x1f' | ' ' | '\u{85}') || (c > '\u{85}' && c.is_whitespace())
}

/// `str.split()` without arguments.
pub fn split_ws(s: &str) -> Vec<&str> {
    s.split(is_space).filter(|p| !p.is_empty()).collect()
}

/// The result of Python's `int(x)` when the value goes on into SQL: SQLite's integers are 64 bits, so a larger Python
/// int fails there (an unhandled `OverflowError`, Werkzeug's 500 page).
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum PyInt {
    Small(i64),
    Big,
}

/// Why `int(x)` failed: `ValueError` (a bad string, NaN), `TypeError` (None, list, dict), `OverflowError` (infinity).
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum IntErr {
    Value,
    Type,
    Overflow,
}

/// `int(s)` for a string: surrounding whitespace, a sign, decimal digits with single underscores between them.
pub fn int_str(s: &str) -> Result<PyInt, IntErr> {
    let t = s.trim_matches(is_space);
    let (neg, digits) = match t.as_bytes().first() {
        Some(b'-') => (true, &t[1..]),
        Some(b'+') => (false, &t[1..]),
        _ => (false, t),
    };
    if digits.is_empty() || digits.starts_with('_') || digits.ends_with('_') || digits.contains("__") {
        return Err(IntErr::Value);
    }
    let mut acc: i128 = 0;
    let mut big = false;
    for c in digits.chars() {
        match c {
            '_' => {}
            '0'..='9' => {
                if !big {
                    acc = acc * 10 + (c as i128 - '0' as i128);
                    if acc > i64::MAX as i128 + 1 {
                        big = true;
                    }
                }
            }
            _ => return Err(IntErr::Value),
        }
    }
    let v = if neg { -acc } else { acc };
    if big || v > i64::MAX as i128 || v < i64::MIN as i128 {
        return Ok(PyInt::Big);
    }
    Ok(PyInt::Small(v as i64))
}

/// `int(value)` for a value from a JSON body (marshmallow 2 `Integer`, PyJWT's claim checks).
pub fn int_value(v: &Value) -> Result<PyInt, IntErr> {
    match v {
        Value::Bool(b) => Ok(PyInt::Small(*b as i64)),
        Value::Number(n) => {
            if let Some(i) = n.as_i64() {
                Ok(PyInt::Small(i))
            } else if n.as_u64().is_some() {
                Ok(PyInt::Big)
            } else {
                let f = n.as_f64().unwrap_or(f64::NAN);
                if f.is_nan() {
                    Err(IntErr::Value)
                } else if f.is_infinite() {
                    Err(IntErr::Overflow)
                } else {
                    let t = f.trunc();
                    if t >= -9.223_372_036_854_776e18 && t < 9.223_372_036_854_776e18 { Ok(PyInt::Small(t as i64)) } else { Ok(PyInt::Big) }
                }
            }
        }
        Value::String(s) => int_str(s),
        _ => Err(IntErr::Type),
    }
}

/// The message of Python's `UnicodeDecodeError` for `bytes.decode('utf-8')`, or the decoded text.
pub fn decode_utf8(b: &[u8]) -> Result<String, String> {
    match std::str::from_utf8(b) {
        Ok(s) => Ok(s.to_string()),
        Err(e) => {
            let pos = e.valid_up_to();
            let byte = b[pos];
            let reason = match e.error_len() {
                None => "unexpected end of data",
                Some(_) if (0x80..0xc2).contains(&byte) || byte > 0xf4 => "invalid start byte",
                Some(_) => "invalid continuation byte",
            };
            Err(format!("'utf-8' codec can't decode byte 0x{byte:02x} in position {pos}: {reason}"))
        }
    }
}

/// `binascii.a2b_base64(s, strict_mode=False)` after `urlsafe_b64decode`'s `-`/`_` translation: characters outside the
/// alphabet are skipped, a complete quad of padding stops, leftover data characters are an error.
pub fn a2b_base64_urlsafe(input: &[u8]) -> Option<Vec<u8>> {
    let mut out = Vec::new();
    let (mut quad, mut left, mut pads) = (0u8, 0u32, 0u8);
    for &c in input {
        if c == b'=' {
            if quad >= 2 {
                pads += 1;
                if quad + pads >= 4 {
                    return Some(out);
                }
            }
            continue;
        }
        let v = match c {
            b'A'..=b'Z' => c - b'A',
            b'a'..=b'z' => c - b'a' + 26,
            b'0'..=b'9' => c - b'0' + 52,
            b'-' | b'+' => 62,
            b'_' | b'/' => 63,
            _ => continue,
        } as u32;
        pads = 0;
        match quad {
            0 => {
                quad = 1;
                left = v;
            }
            1 => {
                quad = 2;
                out.push(((left << 2) | (v >> 4)) as u8);
                left = v & 0x0f;
            }
            2 => {
                quad = 3;
                out.push(((left << 4) | (v >> 2)) as u8);
                left = v & 0x03;
            }
            _ => {
                quad = 0;
                out.push(((left << 6) | v) as u8);
                left = 0;
            }
        }
    }
    if quad != 0 { None } else { Some(out) }
}

/// Werkzeug's `request.args`: `&`-separated pairs, `+` is a space, percent escapes decoded as UTF-8 with replacement.
/// Pairs keep their order; `.get(name)` is the first one.
pub fn query_pairs(query: Option<&str>) -> Vec<(String, String)> {
    let Some(q) = query else { return Vec::new() };
    q.split('&')
        .filter(|p| !p.is_empty())
        .map(|p| {
            let (k, v) = p.split_once('=').unwrap_or((p, ""));
            (unquote_plus(k), unquote_plus(v))
        })
        .collect()
}

fn unquote_plus(s: &str) -> String {
    let s = s.replace('+', " ");
    String::from_utf8_lossy(&percent_encoding::percent_decode_str(&s).collect::<Vec<u8>>()).into_owned()
}

/// `dt.datetime.utcnow()`: naive UTC with microseconds.
pub fn utcnow() -> NaiveDateTime {
    let n = Utc::now().naive_utc();
    n.with_nanosecond(n.nanosecond() / 1000 * 1000).unwrap_or(n)
}

/// SQLAlchemy's SQLite `DATETIME` storage format.
pub fn db_datetime(d: &NaiveDateTime) -> String {
    d.format("%Y-%m-%d %H:%M:%S%.6f").to_string()
}

pub fn parse_db_datetime(s: &str) -> Option<NaiveDateTime> {
    NaiveDateTime::parse_from_str(s, "%Y-%m-%d %H:%M:%S%.f").or_else(|_| NaiveDateTime::parse_from_str(s, "%Y-%m-%d %H:%M:%S")).ok()
}

/// marshmallow 2 `DateTime` dump: the naive value as UTC, `datetime.isoformat()` (no fraction when it is zero).
pub fn iso(stored: &str) -> Value {
    match parse_db_datetime(stored) {
        Some(d) => {
            let frac = if d.nanosecond() == 0 { String::new() } else { format!(".{:06}", d.nanosecond() / 1000) };
            Value::String(format!("{}{frac}+00:00", d.format("%Y-%m-%dT%H:%M:%S")))
        }
        None => Value::Null,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ints() {
        assert_eq!(int_str(" 12 "), Ok(PyInt::Small(12)));
        assert_eq!(int_str("1_000"), Ok(PyInt::Small(1000)));
        assert_eq!(int_str("-3"), Ok(PyInt::Small(-3)));
        assert_eq!(int_str(""), Err(IntErr::Value));
        assert_eq!(int_str("abc"), Err(IntErr::Value));
        assert_eq!(int_str("1__0"), Err(IntErr::Value));
        assert_eq!(int_str("99999999999999999999"), Ok(PyInt::Big));
        assert_eq!(int_value(&serde_json::json!(2.9)), Ok(PyInt::Small(2)));
        assert_eq!(int_value(&serde_json::json!(true)), Ok(PyInt::Small(1)));
        assert_eq!(int_value(&serde_json::json!(null)), Err(IntErr::Type));
    }

    #[test]
    fn base64_like_python() {
        // "abc" padded to "abc=": two bytes, 0x69 0xb7 (the probes' malformed token)
        assert_eq!(a2b_base64_urlsafe(b"abc="), Some(vec![0x69, 0xb7]));
        assert_eq!(a2b_base64_urlsafe(b"a==="), None);
        assert_eq!(decode_utf8(&[0x69, 0xb7]).unwrap_err(), "'utf-8' codec can't decode byte 0xb7 in position 1: invalid start byte");
    }

    #[test]
    fn iso_dump() {
        assert_eq!(iso("2026-12-16 17:18:13.258225"), Value::String("2026-12-16T17:18:13.258225+00:00".into()));
        assert_eq!(iso("2026-12-16 17:18:13.000000"), Value::String("2026-12-16T17:18:13+00:00".into()));
    }
}
