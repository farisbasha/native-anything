//! Text rules of the original: pydantic's `validate_email` (email-validator 2.1, no deliverability check) and Django's
//! `slugify`.

use unicode_normalization::UnicodeNormalization;

const ATEXT: &str = "!#$%&'*+-/=?^_`{|}~";

fn local_ok(local: &str) -> bool {
    if local.is_empty() || local.chars().count() > 64 || local.starts_with('.') || local.ends_with('.') || local.contains("..") {
        return false;
    }
    local.chars().all(|c| c.is_ascii_alphanumeric() || c == '.' || ATEXT.contains(c) || (!c.is_ascii() && !c.is_control() && !c.is_whitespace()))
}

/// email-validator's special-use domain names, refused unless in a test environment.
const SPECIAL_USE: &[&str] = &["arpa", "invalid", "local", "localhost", "onion", "test"];

fn domain_ok(domain: &str) -> bool {
    if domain.is_empty() || domain.len() > 253 || domain.ends_with('.') || domain.starts_with('.') {
        return false;
    }
    let labels: Vec<&str> = domain.split('.').collect();
    // "It should have a period."
    if labels.len() < 2 {
        return false;
    }
    for l in &labels {
        if l.is_empty() || l.len() > 63 || l.starts_with('-') || l.ends_with('-') {
            return false;
        }
        if !l.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || (!c.is_ascii() && c.is_alphanumeric())) {
            return false;
        }
    }
    let tld = labels[labels.len() - 1];
    if tld.chars().all(|c| c.is_ascii_digit()) {
        return false;
    }
    !SPECIAL_USE.iter().any(|s| domain == *s || domain.ends_with(&format!(".{s}")))
}

/// `validate_email(v)[1]`: the normalised address (domain lower case), or `None` for "is invalid".
pub fn valid_email(v: &str) -> Option<String> {
    let (local, domain) = v.rsplit_once('@')?;
    if local.contains('@') {
        return None;
    }
    let domain = domain.to_lowercase();
    let local: String = local.nfc().collect();
    if !local_ok(&local) || !domain_ok(&domain) || local.len() + 1 + domain.len() > 254 {
        return None;
    }
    Some(format!("{local}@{domain}"))
}

/// `django.utils.text.slugify`: NFKD to ASCII, lower case, drop what is not a word character, space or hyphen,
/// collapse runs of hyphens and spaces into one hyphen, strip `-` and `_` at both ends.
pub fn slugify(value: &str) -> String {
    let ascii: String = value.nfkd().filter(char::is_ascii).collect::<String>().to_lowercase();
    let kept: String = ascii.chars().filter(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '-' || c.is_ascii_whitespace() || *c == '\u{b}').collect();
    let mut out = String::new();
    let mut run = false;
    for c in kept.chars() {
        if c == '-' || c.is_ascii_whitespace() || c == '\u{b}' {
            if !run {
                out.push('-');
            }
            run = true;
        } else {
            out.push(c);
            run = false;
        }
    }
    out.trim_matches(|c| c == '-' || c == '_').to_string()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn email_and_slug() {
        assert_eq!(valid_email("U1@Example.COM").as_deref(), Some("U1@example.com"));
        assert_eq!(valid_email("ea_badmail_r1_not_an_email"), None);
        assert_eq!(valid_email("ea_dup_r1@"), None);
        assert_eq!(valid_email("not-an-email"), None);
        assert!(valid_email("carolr1@fixture.dev").is_some());
        assert_eq!(slugify("Test Article r1"), "test-article-r1");
        assert_eq!(slugify("  Héllo,  Wörld -- x_ "), "hello-world-x");
    }
}
