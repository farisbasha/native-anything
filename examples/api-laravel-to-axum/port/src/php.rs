//! PHP value semantics the original relies on: how JSON values look to PHP (`is_string`, `is_numeric`, string casts,
//! truthiness, `(int)`), `filter_var(..., FILTER_VALIDATE_INT)`, and `json_encode` with Laravel's flags.

use serde::Serialize;
use serde_json::Value;
use std::io;

/// `(string) $value` for a scalar.
pub fn to_string(v: &Value) -> String {
    match v {
        Value::Null => String::new(),
        Value::Bool(true) => "1".into(),
        Value::Bool(false) => String::new(),
        Value::Number(n) => {
            if n.is_i64() || n.is_u64() {
                n.to_string()
            } else {
                let f = n.as_f64().unwrap_or(0.0);
                if f.fract() == 0.0 && f.abs() < 1e15 { format!("{}", f as i64) } else { format!("{f}") }
            }
        }
        Value::String(s) => s.clone(),
        _ => "Array".into(),
    }
}

/// PHP's `is_numeric`: a number, or a numeric string (leading and trailing whitespace allowed, PHP 8).
pub fn is_numeric(v: &Value) -> bool {
    match v {
        Value::Number(_) => true,
        Value::String(s) => numeric_str(s).is_some(),
        _ => false,
    }
}

fn is_ws(c: char) -> bool {
    matches!(c, ' ' | '\t' | '\n' | '\r' | '\x0b' | '\x0c')
}

/// The value of a numeric string, or `None`.
pub fn numeric_str(s: &str) -> Option<f64> {
    let t = s.trim_matches(is_ws);
    let b = t.as_bytes();
    let mut i = 0;
    if i < b.len() && (b[i] == b'+' || b[i] == b'-') {
        i += 1;
    }
    let digits_start = i;
    while i < b.len() && b[i].is_ascii_digit() {
        i += 1;
    }
    let mut digits = i - digits_start;
    if i < b.len() && b[i] == b'.' {
        i += 1;
        let f = i;
        while i < b.len() && b[i].is_ascii_digit() {
            i += 1;
        }
        digits += i - f;
    }
    if digits == 0 {
        return None;
    }
    if i < b.len() && (b[i] == b'e' || b[i] == b'E') {
        let mut j = i + 1;
        if j < b.len() && (b[j] == b'+' || b[j] == b'-') {
            j += 1;
        }
        let e = j;
        while j < b.len() && b[j].is_ascii_digit() {
            j += 1;
        }
        if j > e {
            i = j;
        }
    }
    if i != b.len() {
        return None;
    }
    t.parse::<f64>().ok()
}

/// `filter_var($value, FILTER_VALIDATE_INT) !== false` (the `integer` rule).
pub fn filter_int(v: &Value) -> Option<i64> {
    let s = match v {
        Value::Null | Value::Array(_) | Value::Object(_) => return None,
        Value::Number(n) if !(n.is_i64() || n.is_u64()) => {
            let f = n.as_f64()?;
            if f.fract() != 0.0 || !f.is_finite() || f.abs() >= 9.2e18 {
                return None;
            }
            return Some(f as i64);
        }
        other => to_string(other),
    };
    let t = s.trim_matches(|c: char| matches!(c, ' ' | '\t' | '\n' | '\r' | '\x0b' | '\0'));
    let (neg, d) = match t.as_bytes().first() {
        Some(b'-') => (true, &t[1..]),
        Some(b'+') => (false, &t[1..]),
        _ => (false, t),
    };
    if d.is_empty() || !d.bytes().all(|c| c.is_ascii_digit()) || (d.len() > 1 && d.starts_with('0')) {
        return None;
    }
    let n: i64 = d.parse().ok()?;
    Some(if neg { -n } else { n })
}

/// `(int) $value`.
pub fn to_int(v: &Value) -> i64 {
    match v {
        Value::Bool(b) => *b as i64,
        Value::Number(n) => n.as_i64().unwrap_or_else(|| n.as_f64().map(|f| f as i64).unwrap_or(0)),
        Value::String(s) => int_prefix(s),
        _ => 0,
    }
}

/// `(int) "12abc"` is 12, `(int) "1e3"` is 1000, `(int) "abc"` is 0.
pub fn int_prefix(s: &str) -> i64 {
    let t = s.trim_start_matches(is_ws);
    let b = t.as_bytes();
    let mut i = 0;
    if i < b.len() && (b[i] == b'+' || b[i] == b'-') {
        i += 1;
    }
    while i < b.len() && b[i].is_ascii_digit() {
        i += 1;
    }
    let mut float = false;
    let mut j = i;
    if j < b.len() && b[j] == b'.' {
        j += 1;
        while j < b.len() && b[j].is_ascii_digit() {
            j += 1;
        }
        float = true;
    }
    if j < b.len() && (b[j] == b'e' || b[j] == b'E') {
        let mut k = j + 1;
        if k < b.len() && (b[k] == b'+' || b[k] == b'-') {
            k += 1;
        }
        let e = k;
        while k < b.len() && b[k].is_ascii_digit() {
            k += 1;
        }
        if k > e {
            j = k;
            float = true;
        }
    }
    if float {
        return t[..j].parse::<f64>().map(|f| f as i64).unwrap_or(0);
    }
    t[..i].parse::<i64>().unwrap_or(0)
}

/// PHP truthiness (`if ($tag = $filter->get('tag'))`): `""` and `"0"` are false.
pub fn truthy(v: &Value) -> bool {
    match v {
        Value::Null => false,
        Value::Bool(b) => *b,
        Value::Number(n) => n.as_f64() != Some(0.0),
        Value::String(s) => !(s.is_empty() || s == "0"),
        Value::Array(a) => !a.is_empty(),
        Value::Object(o) => !o.is_empty(),
    }
}

/// `mb_strlen((string) $value)`, or `count()` for an array (the `max`, `min` size).
pub fn size(v: &Value, numeric_rule: bool) -> f64 {
    if numeric_rule && is_numeric(v) {
        return match v {
            Value::Number(n) => n.as_f64().unwrap_or(0.0),
            Value::String(s) => numeric_str(s).unwrap_or(0.0),
            _ => 0.0,
        };
    }
    match v {
        Value::Array(a) => a.len() as f64,
        Value::Object(o) => o.len() as f64,
        other => to_string(other).chars().count() as f64,
    }
}

/// `json_encode` with PHP's default escaping: `\/` and `\uXXXX` for non-ASCII.
struct PhpFormatter {
    slashes: bool,
}

impl serde_json::ser::Formatter for PhpFormatter {
    fn write_string_fragment<W: ?Sized + io::Write>(&mut self, w: &mut W, fragment: &str) -> io::Result<()> {
        for c in fragment.chars() {
            if c == '/' && self.slashes {
                w.write_all(b"\\/")?;
            } else if c.is_ascii() {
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

/// `response()->json($data)`.
pub fn json_encode(v: &Value) -> Vec<u8> {
    let mut out = Vec::new();
    let mut ser = serde_json::Serializer::with_formatter(&mut out, PhpFormatter { slashes: true });
    v.serialize(&mut ser).expect("serialize");
    out
}

/// `JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES` (the exception handler's own JSON).
pub fn json_encode_pretty(v: &Value) -> Vec<u8> {
    fn write(v: &Value, ind: usize, out: &mut String) {
        let pad = "    ".repeat(ind);
        match v {
            Value::Object(m) if !m.is_empty() => {
                out.push_str("{\n");
                let n = m.len();
                for (i, (k, x)) in m.iter().enumerate() {
                    out.push_str(&format!("{pad}    {}: ", scalar(&Value::String(k.clone()))));
                    write(x, ind + 1, out);
                    out.push_str(if i + 1 < n { ",\n" } else { "\n" });
                }
                out.push_str(&format!("{pad}}}"));
            }
            Value::Array(a) if !a.is_empty() => {
                out.push_str("[\n");
                let n = a.len();
                for (i, x) in a.iter().enumerate() {
                    out.push_str(&format!("{pad}    "));
                    write(x, ind + 1, out);
                    out.push_str(if i + 1 < n { ",\n" } else { "\n" });
                }
                out.push_str(&format!("{pad}]"));
            }
            other => out.push_str(&scalar(other)),
        }
    }
    fn scalar(v: &Value) -> String {
        let mut out = Vec::new();
        let mut ser = serde_json::Serializer::with_formatter(&mut out, PhpFormatter { slashes: false });
        v.serialize(&mut ser).expect("serialize");
        String::from_utf8(out).expect("utf8")
    }
    let mut s = String::new();
    write(v, 0, &mut s);
    s.into_bytes()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn ints() {
        assert_eq!(filter_int(&json!("5")), Some(5));
        assert_eq!(filter_int(&json!("007")), None);
        assert_eq!(filter_int(&json!("1.5")), None);
        assert_eq!(filter_int(&json!(true)), Some(1));
        assert_eq!(filter_int(&json!(5.0)), Some(5));
        assert_eq!(int_prefix("12abc"), 12);
        assert_eq!(int_prefix("1e3"), 1000);
        assert_eq!(int_prefix("abc"), 0);
        assert!(is_numeric(&json!(" 12 ")));
        assert!(!is_numeric(&json!("abc")));
    }

    #[test]
    fn encode() {
        assert_eq!(String::from_utf8(json_encode(&json!({"a": "x/y é"}))).unwrap(), r#"{"a":"x\/y é"}"#);
        assert_eq!(String::from_utf8(json_encode_pretty(&json!({"message": ""}))).unwrap(), "{\n    \"message\": \"\"\n}");
    }
}
