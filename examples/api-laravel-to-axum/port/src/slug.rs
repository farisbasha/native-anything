//! `Str::slug($title)` (Laravel 9): ASCII transliteration, `_` to `-`, `@` to `-at-`, lower case, drop everything but
//! `-`, letters, numbers and whitespace, collapse runs of `-` and whitespace, trim `-`. The transliteration is
//! `voku/portable-ascii`; this port only strips combining marks after NFKD, which covers Latin diacritics (other
//! scripts are not covered by the proof).

use regex::Regex;
use std::sync::LazyLock;
use unicode_normalization::UnicodeNormalization;

static DROP: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"[^-\pL\pN\s]+").expect("drop"));
static RUNS: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"[-\s]+").expect("runs"));
static MARKS: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"\p{M}+").expect("marks"));

pub fn slug(title: &str) -> String {
    let ascii: String = title.nfkd().collect();
    let s = MARKS.replace_all(&ascii, "").into_owned();
    let s = s.replace('_', "-").replace('@', "-at-");
    let s = DROP.replace_all(&s.to_lowercase(), "").into_owned();
    let s = RUNS.replace_all(&s, "-").into_owned();
    s.trim_matches('-').to_string()
}

#[cfg(test)]
mod tests {
    #[test]
    fn slugs() {
        assert_eq!(super::slug("Test Article r1"), "test-article-r1");
        assert_eq!(super::slug("Héllo_wörld @ home!"), "hello-world-at-home");
    }
}
