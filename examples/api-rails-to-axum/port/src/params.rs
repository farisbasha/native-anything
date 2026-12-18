//! `params` of a Rails request: the query string (Rack's nested parser), then the body (JSON for the JSON types, a
//! form for `application/x-www-form-urlencoded`), then the route's own parameters. A JSON body that does not parse is
//! `ActionDispatch::Http::Parameters::ParseError` (the 400 page); a JSON value that is not an object goes to `_json`.

use crate::rails::{Row, E, R};
use serde_json::{Map, Value};

fn unescape(s: &str) -> String {
    let s = s.replace('+', " ");
    String::from_utf8_lossy(&percent_encoding::percent_decode_str(&s).collect::<Vec<u8>>()).into_owned()
}

/// `a[]=1&a[]=2` is an Array, `a[b]=c` a Hash, a repeated plain key keeps the last value.
pub fn parse_query(s: &str) -> Row {
    let mut out = Map::new();
    for pair in s.split('&').filter(|p| !p.is_empty()) {
        let (k, v) = pair.split_once('=').unwrap_or((pair, ""));
        let key = unescape(k);
        let val = Value::String(unescape(v));
        let (base, mut rest) = match key.find('[') {
            Some(i) if i > 0 => (key[..i].to_string(), &key[i..]),
            _ => (key.clone(), ""),
        };
        let mut segs: Vec<String> = Vec::new();
        while let Some(stripped) = rest.strip_prefix('[') {
            let Some(end) = stripped.find(']') else { break };
            segs.push(stripped[..end].to_string());
            rest = &stripped[end + 1..];
        }
        insert(&mut out, &base, &segs, val);
    }
    out
}

fn insert(m: &mut Row, key: &str, segs: &[String], val: Value) {
    if segs.is_empty() {
        m.insert(key.to_string(), val);
        return;
    }
    if segs[0].is_empty() {
        let e = m.entry(key.to_string()).or_insert_with(|| Value::Array(vec![]));
        if !e.is_array() {
            *e = Value::Array(vec![]);
        }
        let a = e.as_array_mut().expect("array");
        if segs.len() == 1 {
            a.push(val);
        } else {
            let mut inner = Map::new();
            insert(&mut inner, &segs[1], &segs[2..], val);
            a.push(Value::Object(inner));
        }
        return;
    }
    let e = m.entry(key.to_string()).or_insert_with(|| Value::Object(Map::new()));
    if !e.is_object() {
        *e = Value::Object(Map::new());
    }
    insert(e.as_object_mut().expect("object"), &segs[0], &segs[1..], val);
}

pub fn build(query: Option<&str>, content_type: &str, body: &[u8], route: &[(String, String)]) -> R<Row> {
    let mut params = parse_query(query.unwrap_or(""));
    let ty = content_type.split(';').next().unwrap_or("").trim().to_ascii_lowercase();
    let text = String::from_utf8_lossy(body);
    if ["application/json", "text/x-json", "application/jsonrequest"].contains(&ty.as_str()) {
        if !text.trim().is_empty() {
            match serde_json::from_str::<Value>(&text) {
                Ok(Value::Object(o)) => {
                    for (k, v) in o {
                        params.insert(k, v);
                    }
                }
                Ok(other) => {
                    params.insert("_json".into(), other);
                }
                Err(_) => return Err(E::BadRequest),
            }
        }
    } else if ty == "application/x-www-form-urlencoded" {
        for (k, v) in parse_query(&text) {
            params.insert(k, v);
        }
    }
    for (k, v) in route {
        params.insert(k.clone(), Value::String(v.clone()));
    }
    Ok(params)
}
