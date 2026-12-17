//! Java and Spring behaviour the original's answers depend on: `String.hashCode` and `HashSet` iteration order,
//! `Article.toSlug`, Spring's String-to-int conversion, Hibernate Validator's `@Email`, and Spring Boot's error page.

use regex::Regex;
use std::sync::LazyLock;

/// `String.hashCode()` over UTF-16 code units.
pub fn java_string_hash(s: &str) -> i32 {
    s.encode_utf16().fold(0i32, |h, c| h.wrapping_mul(31).wrapping_add(c as i32))
}

/// Iteration order of `new HashSet<>(list)` (OpenJDK 11): the original stores an article's tags in this order.
/// Capacity is `max((int)(n / .75f) + 1, 16)` rounded up to a power of two; a bucket keeps insertion order.
pub fn java_hash_set_order(items: &[Option<String>]) -> Vec<Option<String>> {
    let mut unique: Vec<Option<String>> = Vec::new();
    for x in items {
        if !unique.contains(x) {
            unique.push(x.clone());
        }
    }
    let wanted = ((items.len() as f64 / 0.75).floor() as usize + 1).max(16);
    let n = wanted.next_power_of_two();
    let mut buckets: Vec<Vec<Option<String>>> = vec![Vec::new(); n];
    for x in unique {
        let h = x.as_deref().map(java_string_hash).unwrap_or(0);
        let spread = h ^ ((h as u32) >> 16) as i32;
        buckets[(spread as u32 as usize) & (n - 1)].push(x);
    }
    buckets.into_iter().flatten().collect()
}

static SLUG: LazyLock<Regex> = LazyLock::new(|| Regex::new("[&|\u{fe30}-\u{ffa0}\u{2019}\u{201d} \t\n\u{b}\u{c}\r?,.]+").unwrap());

/// `Article.toSlug(title)`: `title.toLowerCase().replaceAll("[\\&|[\\uFE30-\\uFFA0]|\\’|\\”|\\s\\?\\,\\.]+", "-")`.
pub fn to_slug(title: &str) -> String {
    SLUG.replace_all(&title.to_lowercase(), "-").into_owned()
}

/// Java's whitespace for Spring's `StringUtils.trimAllWhitespace` (`Character.isWhitespace`).
fn java_space(c: char) -> bool {
    matches!(c, '\t' | '\n' | '\u{b}' | '\u{c}' | '\r' | '\u{1c}'..='\u{1f}')
        || (c.is_whitespace() && !matches!(c, '\u{a0}' | '\u{2007}' | '\u{202f}'))
}

/// Spring's String to `int` for `@RequestParam int`: whitespace removed, `0x`/`#` hex, int32 range; `None` is a 400.
pub fn parse_spring_int(text: &str) -> Option<i32> {
    let t: String = text.chars().filter(|c| !java_space(*c)).collect();
    let (neg, body) = match t.as_bytes().first() {
        Some(b'-') => (true, &t[1..]),
        Some(b'+') => (false, &t[1..]),
        _ => (false, &t[..]),
    };
    let hex = body.strip_prefix("0x").or_else(|| body.strip_prefix("0X")).or_else(|| body.strip_prefix('#'));
    let v: i64 = match hex {
        Some(h) if !h.is_empty() && h.bytes().all(|b| b.is_ascii_hexdigit()) => i64::from_str_radix(h, 16).ok()?,
        Some(_) => return None,
        None if !body.is_empty() && body.bytes().all(|b| b.is_ascii_digit()) => body.parse::<i64>().ok()?,
        None => return None,
    };
    let v = if neg { -v } else { v };
    i32::try_from(v).ok()
}

const LOCAL_ATOM: &str = r"[a-z0-9!#$%&'*+/=?^_`{|}~\x{80}-\x{10ffff}-]+";
const LABEL: &str = r"[a-z0-9\x{80}-\x{10ffff}](?:[a-z0-9\x{80}-\x{10ffff}-]{0,61}[a-z0-9\x{80}-\x{10ffff}])?";
static LOCAL: LazyLock<Regex> = LazyLock::new(|| Regex::new(&format!(r"(?i)^{LOCAL_ATOM}(\.{LOCAL_ATOM})*$")).unwrap());
static QUOTED: LazyLock<Regex> = LazyLock::new(|| Regex::new(r#"^"([^"\\]|\\.)*"$"#).unwrap());
static DOMAIN: LazyLock<Regex> = LazyLock::new(|| Regex::new(&format!(r"(?i)^{LABEL}(\.{LABEL})*$")).unwrap());
static IPV4: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^\[(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\]$").unwrap());

/// Close to Hibernate Validator's `@Email`: null and empty are valid, `a@b` is valid.
pub fn is_email(v: Option<&str>) -> bool {
    let Some(v) = v.filter(|v| !v.is_empty()) else { return true };
    let Some(at) = v.rfind('@') else { return false };
    let (local, domain) = (&v[..at], &v[at + 1..]);
    if local.encode_utf16().count() > 64 || domain.encode_utf16().count() > 255 {
        return false;
    }
    if !(LOCAL.is_match(local) || QUOTED.is_match(local)) {
        return false;
    }
    if let Some(c) = IPV4.captures(domain) {
        return (1..=4).all(|i| c[i].parse::<u32>().is_ok_and(|n| n <= 255));
    }
    DOMAIN.is_match(domain)
}

static BCRYPT: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^\$2([ayb])?\$(\d\d)\$[./0-9A-Za-z]{53}").unwrap());

/// Spring Security's BCryptPasswordEncoder checks the stored value's shape before it compares.
pub fn looks_like_bcrypt(s: Option<&str>) -> bool {
    s.is_some_and(|s| BCRYPT.is_match(s))
}

/// `java.util.Date` / Joda instants as Jackson writes them here: ISO-8601 UTC with milliseconds.
pub fn iso(ms: i64) -> String {
    chrono::DateTime::from_timestamp_millis(ms).map(|d| d.format("%Y-%m-%dT%H:%M:%S%.3fZ").to_string()).unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;
    // expected values printed by a JDK 17 (`String.hashCode`, `new HashSet<>(List.of(...))`, the original's slug regex);
    // HashMap's layout is the same in Java 11, which the original runs on
    #[test]
    fn hash_and_order() {
        assert_eq!(java_string_hash("dragons"), 1_912_538_304);
        let v = |s: &[&str]| s.iter().map(|x| Some(x.to_string())).collect::<Vec<_>>();
        assert_eq!(java_hash_set_order(&v(&["dragons", "training"])), v(&["training", "dragons"]));
        assert_eq!(
            java_hash_set_order(&v(&["flow", "Test Tag", "ab", "zz", "dragons"])),
            v(&["zz", "ab", "Test Tag", "flow", "dragons"])
        );
        let many: Vec<String> = (1..=13).map(|i| format!("t{i}")).collect();
        let many: Vec<&str> = many.iter().map(String::as_str).collect();
        assert_eq!(
            java_hash_set_order(&v(&many)),
            v(&["t4", "t5", "t6", "t7", "t8", "t9", "t10", "t12", "t11", "t13", "t1", "t2", "t3"])
        );
    }
    #[test]
    fn slug_int_email() {
        assert_eq!(to_slug("How to train, your Dragon?"), "how-to-train-your-dragon-");
        assert_eq!(parse_spring_int(" 1 0 "), Some(10));
        assert_eq!(parse_spring_int("0x10"), Some(16));
        assert_eq!(parse_spring_int("abc"), None);
        assert_eq!(parse_spring_int("99999999999"), None);
        assert!(is_email(Some("a@b")));
        assert!(!is_email(Some("not-an-email")));
        assert!(is_email(None));
    }
}
