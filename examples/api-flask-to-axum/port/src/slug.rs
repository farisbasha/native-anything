//! `unicode_slugify.slugify(title)` as the original calls it: NFKC, keep letters and numbers of any script and `-_~`,
//! turn separators (category Z) into spaces, strip, collapse runs of `-` and whitespace into one `-`, lower-case.

use unicode_general_category::{get_general_category, GeneralCategory as G};
use unicode_normalization::UnicodeNormalization;

fn major(c: char) -> char {
    match get_general_category(c) {
        G::UppercaseLetter | G::LowercaseLetter | G::TitlecaseLetter | G::ModifierLetter | G::OtherLetter => 'L',
        G::DecimalNumber | G::LetterNumber | G::OtherNumber => 'N',
        G::SpaceSeparator | G::LineSeparator | G::ParagraphSeparator => 'Z',
        _ => '?',
    }
}

pub fn slugify(s: &str) -> String {
    let mut kept = String::new();
    for c in s.nfkc() {
        match major(c) {
            'L' | 'N' => kept.push(c),
            _ if "-_~".contains(c) => kept.push(c),
            'Z' => kept.push(' '),
            _ => {}
        }
    }
    let kept = kept.trim_matches(crate::py::is_space);
    let mut out = String::new();
    let mut in_run = false;
    for c in kept.chars() {
        if c == '-' || crate::py::is_space(c) {
            if !in_run {
                out.push('-');
            }
            in_run = true;
        } else {
            out.push(c);
            in_run = false;
        }
    }
    out.to_lowercase()
}

#[cfg(test)]
mod tests {
    use super::slugify;

    #[test]
    fn like_unicode_slugify() {
        assert_eq!(slugify("Test Article r1"), "test-article-r1");
        assert_eq!(slugify("  Héllo -- Wörld!_~ "), "héllo-wörld_~");
        assert_eq!(slugify("日本語 タイトル"), "日本語-タイトル");
        assert_eq!(slugify("a\u{3000}b"), "a-b");
    }
}
