//! The parts of JavaScript semantics the original's answers depend on: truthiness, number formatting,
//! `parseInt`, `Number()`, `String.prototype.trim`, and the exact TypeError texts V8 writes.
//! The original answers most bad input with a 500 whose body is the JS error message, so these are part of the API.

use serde_json::Value;

/// `!!v` for a JSON value (`None` is `undefined`).
pub fn truthy(v: Option<&Value>) -> bool {
    match v {
        None | Some(Value::Null) => false,
        Some(Value::Bool(b)) => *b,
        Some(Value::Number(n)) => n.as_f64().map(|f| f != 0.0 && !f.is_nan()).unwrap_or(true),
        Some(Value::String(s)) => !s.is_empty(),
        Some(_) => true,
    }
}

/// `obj.key`: an own key of an object; every other JSON value has no such property.
pub fn prop<'a>(v: &'a Value, key: &str) -> Option<&'a Value> {
    match v {
        Value::Object(m) => m.get(key),
        _ => None,
    }
}

/// "undefined" or "null" when `v` is one of them (what V8 names in a TypeError).
pub fn nullish(v: Option<&Value>) -> Option<&'static str> {
    match v {
        None => Some("undefined"),
        Some(Value::Null) => Some("null"),
        _ => None,
    }
}

pub fn read_err(nullish: &str, key: &str) -> String {
    format!("Cannot read properties of {nullish} (reading '{key}')")
}

pub fn destructure_err(key: &str, expr: &str, nullish: &str) -> String {
    format!("Cannot destructure property '{key}' of '{expr}' as it is {nullish}.")
}

/// JS WhiteSpace and LineTerminator code points (what `trim` removes). Not the same set as `char::is_whitespace`:
/// JS removes U+FEFF and keeps U+0085.
pub fn js_space(c: char) -> bool {
    matches!(
        c,
        '\u{9}' | '\u{a}' | '\u{b}' | '\u{c}' | '\u{d}' | ' ' | '\u{a0}' | '\u{1680}' | '\u{2000}'..='\u{200a}'
            | '\u{2028}' | '\u{2029}' | '\u{202f}' | '\u{205f}' | '\u{3000}' | '\u{feff}'
    )
}

pub fn trim(s: &str) -> &str {
    s.trim_matches(js_space)
}

/// `s.length` (UTF-16 code units).
pub fn len16(s: &str) -> usize {
    s.encode_utf16().count()
}

/// `String(n)` for a number.
pub fn num_str(f: f64) -> String {
    if f.is_nan() {
        return "NaN".into();
    }
    if f.is_infinite() {
        return if f > 0.0 { "Infinity".into() } else { "-Infinity".into() };
    }
    if f == 0.0 {
        return "0".into();
    }
    let a = f.abs();
    if (1e-6..1e21).contains(&a) {
        return format!("{f}");
    }
    // exponent form: Rust writes 1e21 and 1.5e-7, JS writes 1e+21 and 1.5e-7
    let s = format!("{f:e}");
    match s.split_once('e') {
        Some((m, e)) if !e.starts_with('-') => format!("{m}e+{e}"),
        _ => s,
    }
}

/// A JSON number value the way JSON.parse holds it (an f64).
pub fn num_value(f: f64) -> Value {
    if f.fract() == 0.0 && f.abs() <= 9_007_199_254_740_992.0 {
        // -0 becomes 0: JSON.stringify writes -0 as 0 and -0 is falsy like 0
        Value::from(f as i64)
    } else {
        serde_json::Number::from_f64(f).map(Value::Number).unwrap_or(Value::Null)
    }
}

/// `parseInt(s)` (radix 10, or 16 after 0x).
pub fn parse_int(s: &str) -> f64 {
    let t = s.trim_start_matches(js_space);
    let (neg, t) = match t.as_bytes().first() {
        Some(b'-') => (true, &t[1..]),
        Some(b'+') => (false, &t[1..]),
        _ => (false, t),
    };
    let (radix, t) = if t.len() >= 2 && (t.starts_with("0x") || t.starts_with("0X")) { (16, &t[2..]) } else { (10, t) };
    let mut v = 0f64;
    let mut any = false;
    for c in t.chars() {
        match c.to_digit(radix) {
            Some(d) => {
                v = v * radix as f64 + d as f64;
                any = true;
            }
            None => break,
        }
    }
    if !any {
        return f64::NAN;
    }
    if neg { -v } else { v }
}

/// `Number(s)` for a string.
pub fn to_number(s: &str) -> f64 {
    let t = trim(s);
    if t.is_empty() {
        return 0.0;
    }
    match t {
        "Infinity" | "+Infinity" => return f64::INFINITY,
        "-Infinity" => return f64::NEG_INFINITY,
        _ => {}
    }
    for (p, r) in [("0x", 16), ("0X", 16), ("0o", 8), ("0O", 8), ("0b", 2), ("0B", 2)] {
        if let Some(rest) = t.strip_prefix(p) {
            if rest.is_empty() {
                return f64::NAN;
            }
            let mut v = 0f64;
            for c in rest.chars() {
                match c.to_digit(r) {
                    Some(d) => v = v * r as f64 + d as f64,
                    None => return f64::NAN,
                }
            }
            return v;
        }
    }
    // StrDecimalLiteral: [+-] (digits [. digits] | . digits) [(e|E) [+-] digits]
    let b = t.as_bytes();
    let mut i = 0;
    if i < b.len() && (b[i] == b'+' || b[i] == b'-') {
        i += 1;
    }
    let int_start = i;
    while i < b.len() && b[i].is_ascii_digit() {
        i += 1;
    }
    let mut digits = i > int_start;
    if i < b.len() && b[i] == b'.' {
        i += 1;
        let f = i;
        while i < b.len() && b[i].is_ascii_digit() {
            i += 1;
        }
        digits |= i > f;
    }
    if !digits {
        return f64::NAN;
    }
    if i < b.len() && (b[i] == b'e' || b[i] == b'E') {
        i += 1;
        if i < b.len() && (b[i] == b'+' || b[i] == b'-') {
            i += 1;
        }
        let e = i;
        while i < b.len() && b[i].is_ascii_digit() {
            i += 1;
        }
        if i == e {
            return f64::NAN;
        }
    }
    if i != b.len() {
        return f64::NAN;
    }
    t.parse::<f64>().unwrap_or(f64::NAN)
}

/// A query value as Express 5 (node `querystring`) gives it: a string, or an array for a repeated key.
#[derive(Clone, Debug)]
pub enum Q {
    Str(String),
    Arr(Vec<String>),
}

impl Q {
    /// `String(v)`: an array joins with ",".
    pub fn js_string(&self) -> String {
        match self {
            Q::Str(s) => s.clone(),
            Q::Arr(a) => a.join(","),
        }
    }
    pub fn truthy(&self) -> bool {
        match self {
            Q::Str(s) => !s.is_empty(),
            Q::Arr(_) => true,
        }
    }
}

/// node `querystring.parse` (what Express 5's "simple" query parser calls).
pub fn parse_query(q: Option<&str>) -> Vec<(String, Q)> {
    let mut out: Vec<(String, Q)> = Vec::new();
    let Some(q) = q else { return out };
    for (n, part) in q.split('&').enumerate() {
        if n >= 1000 {
            break;
        }
        if part.is_empty() {
            continue;
        }
        let (k, v) = part.split_once('=').unwrap_or((part, ""));
        let (k, v) = (qs_unescape(k), qs_unescape(v));
        match out.iter_mut().find(|(ek, _)| *ek == k) {
            Some((_, Q::Str(prev))) => {
                let p = std::mem::take(prev);
                let i = out.iter().position(|(ek, _)| *ek == k).unwrap();
                out[i].1 = Q::Arr(vec![p, v]);
            }
            Some((_, Q::Arr(a))) => a.push(v),
            None => out.push((k, Q::Str(v))),
        }
    }
    out
}

pub fn query_get<'a>(q: &'a [(String, Q)], key: &str) -> Option<&'a Q> {
    q.iter().find(|(k, _)| k == key).map(|(_, v)| v)
}

/// `+` is a space; a valid `%XX` sequence decodes as UTF-8, an invalid one is kept as written.
fn qs_unescape(s: &str) -> String {
    let s = s.replace('+', " ");
    decode_uri_component(&s).unwrap_or_else(|| {
        // querystring.unescapeBuffer: decode what decodes, keep the rest
        let b = s.as_bytes();
        let mut out = Vec::with_capacity(b.len());
        let mut i = 0;
        while i < b.len() {
            if b[i] == b'%' && i + 2 < b.len() {
                if let (Some(h), Some(l)) = (hex(b[i + 1]), hex(b[i + 2])) {
                    out.push(h * 16 + l);
                    i += 3;
                    continue;
                }
            }
            out.push(b[i]);
            i += 1;
        }
        String::from_utf8_lossy(&out).into_owned()
    })
}

fn hex(c: u8) -> Option<u8> {
    (c as char).to_digit(16).map(|d| d as u8)
}

/// `decodeURIComponent`: `None` where JS throws a URIError.
pub fn decode_uri_component(s: &str) -> Option<String> {
    if !s.contains('%') {
        return Some(s.to_string());
    }
    let b = s.as_bytes();
    let mut out = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        if b[i] == b'%' {
            let (h, l) = (b.get(i + 1).and_then(|c| hex(*c))?, b.get(i + 2).and_then(|c| hex(*c))?);
            out.push(h * 16 + l);
            i += 3;
        } else {
            out.push(b[i]);
            i += 1;
        }
    }
    String::from_utf8(out).ok()
}

/// `util.inspect` of a small JSON value, as Sequelize puts it in "Invalid value ..." messages.
pub fn inspect(v: &Value) -> String {
    match v {
        Value::Null => "null".into(),
        Value::Bool(b) => b.to_string(),
        Value::Number(n) => num_str(n.as_f64().unwrap_or(f64::NAN)),
        Value::String(s) => format!("'{}'", s.replace('\\', "\\\\").replace('\'', "\\'")),
        Value::Array(a) if a.is_empty() => "[]".into(),
        Value::Array(a) => format!("[ {} ]", a.iter().map(inspect).collect::<Vec<_>>().join(", ")),
        Value::Object(m) if m.is_empty() => "{}".into(),
        Value::Object(m) => format!(
            "{{ {} }}",
            m.iter().map(|(k, v)| format!("{}: {}", inspect_key(k), inspect(v))).collect::<Vec<_>>().join(", ")
        ),
    }
}

fn inspect_key(k: &str) -> String {
    let ident = !k.is_empty()
        && !k.starts_with(|c: char| c.is_ascii_digit())
        && k.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '$');
    if ident { k.to_string() } else { format!("'{}'", k.replace('\'', "\\'")) }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn numbers() {
        assert_eq!(num_str(3.0), "3");
        assert_eq!(num_str(-0.0), "0");
        assert_eq!(num_str(4.5), "4.5");
        assert_eq!(num_str(1e21), "1e+21");
        assert_eq!(num_str(1e20), "100000000000000000000");
        assert_eq!(num_str(1.5e-7), "1.5e-7");
        assert!(parse_int("abc").is_nan());
        assert_eq!(parse_int(" 12px"), 12.0);
        assert_eq!(parse_int("0x10"), 16.0);
        assert_eq!(parse_int("-1"), -1.0);
        assert!(to_number("abc").is_nan());
        assert_eq!(to_number(""), 0.0);
        assert_eq!(to_number(" 1e3 "), 1000.0);
        assert!(to_number("inf").is_nan());
    }
    #[test]
    fn query() {
        let q = parse_query(Some("a=1&a=2&b=x+y&c=%E0%A4%A"));
        assert!(matches!(query_get(&q, "a"), Some(Q::Arr(v)) if v.len() == 2));
        assert_eq!(query_get(&q, "b").unwrap().js_string(), "x y");
        // node querystring: decodes what it can, so the lone byte pair becomes U+FFFD
        assert_eq!(query_get(&q, "c").unwrap().js_string(), "\u{fffd}%A");
    }
}
