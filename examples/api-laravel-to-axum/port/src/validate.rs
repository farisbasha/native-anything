//! The parts of Laravel 9's validator the original's form requests use, with its English messages
//! (`lang/en/validation.php`). Kept from `Illuminate\Validation\Validator`:
//!
//! - a rule runs only when the attribute is present, or when the rule is implicit (`required*`); a blank string runs
//!   only implicit rules; `sometimes` skips an absent attribute; `nullable` skips `null`
//! - `unique` does not run once the attribute has a message (`hasNotFailedPreviousRuleIfPresenceRule`)
//! - after a failed implicit rule the attribute's other rules are skipped (`shouldStopValidating`)
//! - a message is added once per attribute (`MessageBag::isUnique`)
//! - `max` and `min` measure numbers with a numeric rule, arrays by count, anything else by `mb_strlen`; the message
//!   is chosen by the attribute's rules (`getAttributeType`)

use crate::php::{filter_int, is_numeric, size, to_string};
use regex::Regex;
use serde_json::{Map, Value};
use sqlx_postgres::PgPool;
use std::sync::LazyLock;

pub enum Rule {
    Required,
    RequiredWith(&'static [&'static str]),
    RequiredWithoutAll(&'static [&'static str]),
    Sometimes,
    Nullable,
    Str,
    Array,
    Integer,
    Email,
    Url,
    Max(f64),
    Min(f64),
    Regex(&'static LazyLock<Regex>),
    Unique { table: &'static str, column: &'static str, ignore: Option<i64> },
    PasswordMin(usize),
}

impl Rule {
    fn implicit(&self) -> bool {
        matches!(self, Rule::Required | Rule::RequiredWith(_) | Rule::RequiredWithoutAll(_))
    }
}

pub type Errors = Vec<(String, Vec<String>)>;

/// `Str::snake($attribute)` with `_` as spaces: `tagList.0` is `tag list.0`.
pub fn display(attr: &str) -> String {
    let mut out = String::new();
    let mut prev: Option<char> = None;
    for c in attr.chars() {
        if c.is_uppercase() && prev.is_some_and(|p| p.is_lowercase() || p.is_ascii_digit()) {
            out.push('_');
        }
        out.extend(c.to_lowercase());
        prev = Some(c);
    }
    out.replace('_', " ")
}

fn get<'a>(data: &'a Value, path: &[String]) -> Option<&'a Value> {
    let mut cur = data;
    for p in path {
        cur = match cur {
            Value::Object(m) => m.get(p)?,
            Value::Array(a) => a.get(p.parse::<usize>().ok()?)?,
            _ => return None,
        };
    }
    Some(cur)
}

/// `validateRequired`: not null, not a blank string, not an empty array.
fn filled(v: Option<&Value>) -> bool {
    match v {
        None | Some(Value::Null) => false,
        Some(Value::String(s)) => !s.trim_matches(|c: char| matches!(c, ' ' | '\t' | '\n' | '\r' | '\0' | '\x0b')).is_empty(),
        Some(Value::Array(a)) => !a.is_empty(),
        Some(Value::Object(o)) => !o.is_empty(),
        Some(_) => true,
    }
}

/// `tagList.*` expanded against the data.
fn expand(data: &Value, pattern: &str) -> Vec<Vec<String>> {
    let mut paths: Vec<Vec<String>> = vec![vec![]];
    for seg in pattern.split('.') {
        let mut next = Vec::new();
        for p in &paths {
            if seg == "*" {
                match get(data, p) {
                    Some(Value::Object(m)) => next.extend(m.keys().map(|k| [p.clone(), vec![k.clone()]].concat())),
                    Some(Value::Array(a)) => next.extend((0..a.len()).map(|i| [p.clone(), vec![i.to_string()]].concat())),
                    _ => {}
                }
            } else {
                next.push([p.clone(), vec![seg.to_string()]].concat());
            }
        }
        paths = next;
    }
    paths
}

static EMAIL: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*$").expect("email")
});

/// The pattern of `validateUrl` (Laravel 9.17, derived from Symfony's UrlValidator), with PHP's `$` (end, or before a
/// final newline).
static URL: LazyLock<Regex> = LazyLock::new(|| Regex::new(include_str!("url.regex").trim_end()).expect("url regex"));

/// `Builder::where($column, '=', $array)` binds the first scalar of the flattened array.
fn flat_first(v: &Value) -> Option<String> {
    match v {
        Value::Array(a) => a.iter().find_map(flat_first),
        Value::Object(o) => o.values().find_map(flat_first),
        Value::Null => None,
        other => Some(to_string(other)),
    }
}

async fn taken(db: &PgPool, table: &str, column: &str, value: &Value, ignore: Option<i64>) -> Result<bool, sqlx_core::error::Error> {
    let Some(v) = flat_first(value) else { return Ok(false) };
    let sql = match ignore {
        Some(_) => format!("select count(*) as aggregate from \"{table}\" where \"{column}\" = $1 and \"id\" <> $2"),
        None => format!("select count(*) as aggregate from \"{table}\" where \"{column}\" = $1"),
    };
    let mut q = sqlx_core::query_scalar::query_scalar::<_, i64>(&sql).bind(v);
    if let Some(id) = ignore {
        q = q.bind(id);
    }
    Ok(q.fetch_one(db).await? > 0)
}

/// Runs the rules; returns the messages by attribute (in rule order) and `validated()`.
pub async fn validate(db: &PgPool, data: &Value, rules: &[(&str, Vec<Rule>)]) -> Result<(Errors, Map<String, Value>), sqlx_core::error::Error> {
    let mut errors: Errors = Vec::new();
    let mut validated = Map::new();
    for (pattern, list) in rules {
        let numeric = list.iter().any(|r| matches!(r, Rule::Integer));
        let array = list.iter().any(|r| matches!(r, Rule::Array));
        let sometimes = list.iter().any(|r| matches!(r, Rule::Sometimes));
        let nullable = list.iter().any(|r| matches!(r, Rule::Nullable));
        let has_implicit = list.iter().any(Rule::implicit);
        let kind = if numeric { "numeric" } else if array { "array" } else { "string" };
        for path in expand(data, pattern) {
            let attr = path.join(".");
            let value = get(data, &path);
            let present = value.is_some();
            let shown = display(&attr);
            let mut msgs: Vec<String> = Vec::new();
            let mut stop = false;
            for rule in list {
                if stop {
                    break;
                }
                if matches!(rule, Rule::Sometimes | Rule::Nullable) {
                    continue;
                }
                let implicit = rule.implicit();
                let blank = matches!(value, Some(Value::String(s)) if s.trim().is_empty());
                if !(if blank { implicit } else { present || implicit }) {
                    continue;
                }
                if sometimes && !present {
                    continue;
                }
                if !implicit && nullable && matches!(value, Some(Value::Null)) {
                    continue;
                }
                if matches!(rule, Rule::Unique { .. }) && !msgs.is_empty() {
                    continue;
                }
                let v = value.unwrap_or(&Value::Null);
                let add = |m: String, msgs: &mut Vec<String>| {
                    if !msgs.contains(&m) {
                        msgs.push(m);
                    }
                };
                let failed: Option<String> = match rule {
                    Rule::Required => (!filled(value)).then(|| format!("The {shown} field is required.")),
                    Rule::RequiredWith(others) => {
                        let any = others.iter().any(|o| filled(get(data, &[o.to_string()])));
                        (any && !filled(value)).then(|| {
                            format!("The {shown} field is required when {} is present.", others.iter().map(|o| display(o)).collect::<Vec<_>>().join(" / "))
                        })
                    }
                    Rule::RequiredWithoutAll(others) => {
                        let none = others.iter().all(|o| !filled(get(data, &[o.to_string()])));
                        (none && !filled(value)).then(|| {
                            format!("The {shown} field is required when none of {} are present.", others.iter().map(|o| display(o)).collect::<Vec<_>>().join(" / "))
                        })
                    }
                    Rule::Str => (!v.is_string()).then(|| format!("The {shown} must be a string.")),
                    Rule::Array => (!(v.is_array() || v.is_object())).then(|| format!("The {shown} must be an array.")),
                    Rule::Integer => filter_int(v).is_none().then(|| format!("The {shown} must be an integer.")),
                    Rule::Email => (!matches!(v, Value::String(s) if EMAIL.is_match(s))).then(|| format!("The {shown} must be a valid email address.")),
                    Rule::Url => (!matches!(v, Value::String(s) if URL.is_match(s))).then(|| format!("The {shown} must be a valid URL.")),
                    Rule::Max(n) => (size(v, numeric) > *n).then(|| match kind {
                        "numeric" => format!("The {shown} must not be greater than {n}."),
                        "array" => format!("The {shown} must not have more than {n} items."),
                        _ => format!("The {shown} must not be greater than {n} characters."),
                    }),
                    Rule::Min(n) => (size(v, numeric) < *n).then(|| match kind {
                        "numeric" => format!("The {shown} must be at least {n}."),
                        "array" => format!("The {shown} must have at least {n} items."),
                        _ => format!("The {shown} must be at least {n} characters."),
                    }),
                    Rule::Regex(re) => {
                        let ok = (v.is_string() || is_numeric(v)) && re.is_match(&to_string(v));
                        (!ok).then(|| format!("The {shown} format is invalid."))
                    }
                    Rule::Unique { table, column, ignore } => {
                        taken(db, table, column, v, *ignore).await?.then(|| format!("The {shown} has already been taken."))
                    }
                    Rule::PasswordMin(n) => {
                        // Password::min(n) runs its own validator with `string|min:n` and adds its messages
                        if !v.is_string() {
                            add(format!("The {shown} must be a string."), &mut msgs);
                        }
                        (size(v, false) < *n as f64).then(|| format!("The {shown} must be at least {n} characters."))
                    }
                    Rule::Sometimes | Rule::Nullable => None,
                };
                if let Some(m) = failed {
                    add(m, &mut msgs);
                    if has_implicit && implicit {
                        stop = true;
                    }
                }
            }
            if !msgs.is_empty() {
                errors.push((attr.clone(), msgs));
            }
            if present && path.len() == 1 {
                validated.insert(attr, value.cloned().unwrap_or(Value::Null));
            }
        }
    }
    Ok((errors, validated))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names() {
        assert_eq!(display("tagList.0"), "tag list.0");
        assert_eq!(display("email"), "email");
    }

    #[test]
    fn url_pattern() {
        assert!(URL.is_match("https://img.test/a.png"));
        assert!(URL.is_match("http://localhost:8080/x?y=1#z"));
        assert!(!URL.is_match("not a url"));
        assert!(!URL.is_match("javascript:alert(1)"));
    }
}
