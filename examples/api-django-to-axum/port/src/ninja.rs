//! django-ninja's request body and the pydantic v2 rules of the original's input schemas, with pydantic's messages.
//!
//! 1. `request.body` is parsed as JSON whatever the content type: no body is a 422 on `data`, a body that is not JSON a
//!    400 `{"detail": "Cannot parse request body"}`.
//! 2. Schemas read their input through `DjangoGetter`: a value that is not an object is read by attribute, and a
//!    callable attribute is called, so `{"article": "x"}` reads `"x".title()` as the title. Anything else is missing.
//! 3. Validation errors are grouped as `{<last element of loc>: [messages]}` in field order.

use crate::errors::{Reply, R};
use serde_json::{json, Map, Value};

pub const FIELD_REQUIRED: &str = "Field required";
pub const NOT_STR: &str = "Input should be a valid string";
pub const NOT_LIST: &str = "Input should be a valid list";
pub const BLANK: &str = "can't be blank";

#[derive(Default)]
pub struct Errors(Map<String, Value>);

impl Errors {
    pub fn add(&mut self, field: &str, msg: &str) {
        let e = self.0.entry(field.to_string()).or_insert_with(|| Value::Array(vec![]));
        if let Value::Array(a) = e {
            a.push(Value::from(msg));
        }
    }
    pub fn check(self) -> R<()> {
        if self.0.is_empty() { Ok(()) } else { Err(Reply::Json(422, json!({ "errors": self.0 }))) }
    }
}

/// Python's `str.title()`: the first cased character of each run is upper case, the rest lower case.
pub fn py_title(s: &str) -> String {
    let mut out = String::new();
    let mut prev_cased = false;
    for c in s.chars() {
        let cased = c.is_lowercase() || c.is_uppercase();
        if cased {
            if prev_cased { out.extend(c.to_lowercase()) } else { out.extend(c.to_uppercase()) }
        } else {
            out.push(c);
        }
        prev_cased = cased;
    }
    out
}

/// `DjangoGetter(obj).<key>`: a dict key, or the one attribute of a JSON string the schemas ask for (`title`).
pub fn get(obj: &Value, key: &str) -> Option<Value> {
    match obj {
        Value::Object(m) => m.get(key).cloned(),
        Value::String(s) if key == "title" => Some(Value::String(py_title(s))),
        _ => None,
    }
}

/// `Body.model_validate({"data": json.loads(raw)})`, returning the value of the schema's single root field
/// (`user`, `article`, `comment`), or the 400 or 422 the original answers.
pub fn root(raw: &[u8], name: &str) -> R<Value> {
    if raw.is_empty() {
        let mut e = Errors::default();
        e.add("data", FIELD_REQUIRED);
        e.check()?;
    }
    let data: Value = serde_json::from_slice(raw).map_err(|_| Reply::Json(400, json!({ "detail": "Cannot parse request body" })))?;
    match get(&data, name) {
        Some(v) => Ok(v),
        None => {
            let mut e = Errors::default();
            e.add(name, FIELD_REQUIRED);
            e.check()?;
            unreachable!()
        }
    }
}

/// Number of characters as Python counts them (code points).
pub fn py_len(s: &str) -> usize {
    s.chars().count()
}

/// A required `str` field: missing, not a string, or (with `max`) too long.
pub fn req_str(e: &mut Errors, obj: &Value, field: &str, blank_before: bool, max: Option<usize>) -> Option<String> {
    let v = match get(obj, field) {
        None => {
            e.add(field, FIELD_REQUIRED);
            return None;
        }
        Some(v) => v,
    };
    if blank_before && v.as_str() == Some("") {
        e.add(field, BLANK);
        return None;
    }
    let Value::String(s) = v else {
        e.add(field, NOT_STR);
        return None;
    };
    if let Some(m) = max {
        if py_len(&s) > m {
            e.add(field, &format!("String should have at most {m} characters"));
            return None;
        }
    }
    Some(s)
}

/// A `list[str]` field that may be absent (`EMPTY`): `None` absent, `Some(list)` given.
pub fn opt_str_list(e: &mut Errors, obj: &Value, field: &str) -> Option<Vec<String>> {
    let v = get(obj, field)?;
    let Value::Array(items) = v else {
        e.add(field, NOT_LIST);
        return None;
    };
    let mut out = Vec::new();
    let mut ok = true;
    for (i, it) in items.iter().enumerate() {
        match it {
            Value::String(s) => out.push(s.clone()),
            _ => {
                e.add(&i.to_string(), NOT_STR);
                ok = false;
            }
        }
    }
    ok.then_some(out)
}

/// A `str | None` field with default `None` (the article update): `None` absent, `Some(None)` null.
pub fn opt_nullable_str(e: &mut Errors, obj: &Value, field: &str) -> Option<Option<String>> {
    match get(obj, field)? {
        Value::Null => Some(None),
        Value::String(s) => {
            if s.is_empty() {
                e.add(field, BLANK);
            }
            Some(Some(s))
        }
        _ => {
            e.add(field, NOT_STR);
            None
        }
    }
}
