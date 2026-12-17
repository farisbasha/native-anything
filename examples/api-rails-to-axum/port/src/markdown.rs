//! A deliberately small port of the original's Markdown pipeline (Redcarpet, Rouge, html-pipeline filters, sanitize),
//! the same subset the Express port of this original renders (`examples/api-rails-to-express/port/src/markdown.ts`):
//! paragraphs (a single newline stays a newline), strong, emphasis, strikethrough, inline code, links, bare URLs,
//! mentions, floor links, fenced code without a language, HTML escaping, and allow-listed tags without attributes.
//! Not covered (and not in the proof's corpus): headings, lists, tables, block quotes, images, attributes on raw HTML,
//! a language on a fenced block, CJK spacing, Twemoji, video embeds.

use crate::config;
use fancy_regex::{Captures as FCaptures, Regex as FRegex};
use regex::{Captures, Regex};
use std::sync::LazyLock;

const LOGIN: &str = r"A-Za-z0-9\-_.";

fn escape_html(s: &str) -> String {
    s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;")
}

const ALLOWED: &[&str] = &[
    "p", "br", "img", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "pre", "code", "b", "i", "del", "strong", "em", "table", "tr", "td", "tbody", "th",
    "strike", "u", "a", "ul", "ol", "li", "span", "hr", "sub", "sup",
];

fn is_external(link: &str) -> bool {
    static RE: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^[A-Za-z][A-Za-z0-9+.-]*://([^/:?#]*)").expect("ext"));
    let safe = link.split('?').next().unwrap_or("");
    RE.captures(safe).is_some_and(|m| !m[1].is_empty() && m[1].to_lowercase() != config::domain())
}

fn autolink(url: &str) -> String {
    static BAD: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"[^A-Za-z0-9_:@/\-~,$!.=?&#+|%]+").expect("bad"));
    let bad = BAD.find(url).map(|m| m.as_str().to_string()).unwrap_or_default();
    let link = if bad.is_empty() { url.to_string() } else { url.split(bad.as_str()).collect::<Vec<_>>().join("") };
    format!("<a href=\"{link}\" rel=\"nofollow\" target=\"_blank\">{link}</a>{bad}")
}

fn freplace(re: &FRegex, text: &str, f: impl Fn(&FCaptures) -> String) -> String {
    let mut out = String::new();
    let mut last = 0;
    let mut pos = 0;
    while pos <= text.len() {
        let Ok(Some(c)) = re.captures_from_pos(text, pos) else { break };
        let m = c.get(0).expect("match");
        out.push_str(&text[last..m.start()]);
        out.push_str(&f(&c));
        last = m.end();
        pos = if m.end() == m.start() { m.end() + text[m.end()..].chars().next().map_or(1, |ch| ch.len_utf8()) } else { m.end() };
    }
    out.push_str(&text[last.min(text.len())..]);
    out
}

fn inline(src: &str) -> String {
    static CODE: LazyLock<FRegex> = LazyLock::new(|| FRegex::new(r"(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)").expect("code"));
    static LINK: LazyLock<Regex> = LazyLock::new(|| Regex::new(r#"\[([^\]]*)\]\(([^)\s]*)(?:\s+"([^"]*)")?\)"#).expect("link"));
    static AUTO: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(^|[\s(])(https?://[^\s<]+)").expect("auto"));
    static TAG: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"<(/?)([A-Za-z][A-Za-z0-9]*)(\s[^>]*)?>").expect("tag"));
    static STRONG: LazyLock<FRegex> = LazyLock::new(|| FRegex::new(r"\*\*(?=\S)([\s\S]*?\S)\*\*").expect("strong"));
    static DEL: LazyLock<FRegex> = LazyLock::new(|| FRegex::new(r"~~(?=\S)([\s\S]*?\S)~~").expect("del"));
    static EM: LazyLock<FRegex> = LazyLock::new(|| FRegex::new(r"(^|[^A-Za-z0-9_*])\*(?=\S)([^*]*?\S)\*(?![A-Za-z0-9_*])").expect("em"));
    static PH1: LazyLock<Regex> = LazyLock::new(|| Regex::new("\u{1}(\\d+)\u{1}").expect("ph1"));
    static PH0: LazyLock<Regex> = LazyLock::new(|| Regex::new("\u{0}(\\d+)\u{0}").expect("ph0"));

    let codes = std::cell::RefCell::new(Vec::<String>::new());
    let mut t = freplace(&CODE, src, |c| {
        let mut v = codes.borrow_mut();
        v.push(format!("<code>{}</code>", escape_html(c[2].trim())));
        format!("\u{0}{}\u{0}", v.len() - 1)
    });
    let links = std::cell::RefCell::new(Vec::<String>::new());
    let keep = |html: String| {
        let mut v = links.borrow_mut();
        v.push(html);
        format!("\u{1}{}\u{1}", v.len() - 1)
    };
    t = LINK
        .replace_all(&t, |c: &Captures| {
            let content = inline(&c[1]);
            let url = &c[2];
            let title = c.get(3).map_or("", |m| m.as_str());
            if is_external(url) {
                keep(format!("<a href=\"{}\" rel=\"nofollow\" target=\"_blank\" title=\"{title}\">{content}</a>", escape_html(url)))
            } else {
                keep(format!("<a href=\"{}\" title=\"{title}\">{content}</a>", escape_html(url)))
            }
        })
        .into_owned();
    t = AUTO.replace_all(&t, |c: &Captures| format!("{}{}", &c[1], keep(autolink(&c[2])))).into_owned();
    t = TAG
        .replace_all(&t, |c: &Captures| {
            let name = c[2].to_lowercase();
            if ALLOWED.contains(&name.as_str()) && c.get(3).is_none() { keep(format!("<{}{name}>", &c[1])) } else { String::new() }
        })
        .into_owned();
    t = escape_html(&t).replace("&quot;", "\"");
    t = freplace(&STRONG, &t, |c| format!("<strong>{}</strong>", &c[1]));
    t = freplace(&DEL, &t, |c| format!("<del>{}</del>", &c[1]));
    t = freplace(&EM, &t, |c| format!("{}<em>{}</em>", &c[1], &c[2]));
    let links = links.into_inner();
    let codes = codes.into_inner();
    t = PH1.replace_all(&t, |c: &Captures| links[c[1].parse::<usize>().unwrap_or(0)].clone()).into_owned();
    t = PH0.replace_all(&t, |c: &Captures| codes[c[1].parse::<usize>().unwrap_or(0)].clone()).into_owned();
    t
}

fn strip_heredoc(code: &str) -> String {
    let indent = code
        .split('\n')
        .filter(|l| !l.trim().is_empty())
        .map(|l| l.len() - l.trim_start_matches([' ', '\t']).len())
        .min()
        .unwrap_or(0);
    if indent == 0 {
        return code.to_string();
    }
    code.split('\n')
        .map(|l| {
            let n = l.len() - l.trim_start_matches([' ', '\t']).len();
            l[n.min(indent)..].to_string()
        })
        .collect::<Vec<_>>()
        .join("\n")
}

/// `Homeland::Markdown.call`; nil for a blank body.
pub fn markdown(text: Option<&str>) -> Option<String> {
    let text = text?;
    if text.trim().is_empty() {
        return None;
    }
    let prefix = format!("(^|[^{LOGIN}!#/$%&*@\u{FF20}])");
    let mention_in = Regex::new(&format!("{prefix}@([{LOGIN}]{{1,20}})")).expect("mention");
    let users = std::cell::RefCell::new(Vec::<String>::new());
    let norm = mention_in
        .replace_all(text, |c: &Captures| {
            let mut u = users.borrow_mut();
            u.push(c[2].to_string());
            format!("{}@user{}", &c[1], u.len())
        })
        .into_owned();
    let users = users.into_inner();

    static OPEN: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^```\s*(\S*)\s*$").expect("open"));
    static CLOSE: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^```\s*$").expect("close"));
    let norm = norm.replace("\r\n", "\n").replace('\r', "\n");
    let lines: Vec<&str> = norm.split('\n').collect();
    let mut blocks: Vec<(bool, String)> = Vec::new();
    let mut para: Vec<&str> = Vec::new();
    let mut i = 0;
    while i < lines.len() {
        if OPEN.is_match(lines[i]) {
            if !para.is_empty() {
                blocks.push((false, para.join("\n")));
                para.clear();
            }
            let mut body: Vec<&str> = Vec::new();
            i += 1;
            while i < lines.len() && !CLOSE.is_match(lines[i]) {
                body.push(lines[i]);
                i += 1;
            }
            let joined = body.join("\n") + if body.is_empty() { "" } else { "\n" };
            blocks.push((true, strip_heredoc(&joined)));
        } else if lines[i].trim().is_empty() {
            if !para.is_empty() {
                blocks.push((false, para.join("\n")));
                para.clear();
            }
        } else {
            para.push(lines[i]);
        }
        i += 1;
    }
    if !para.is_empty() {
        blocks.push((false, para.join("\n")));
    }

    let mut html = String::new();
    for (code, b) in &blocks {
        if *code {
            html.push_str(&format!("<pre class=\"highlight plaintext\"><code>{}</code></pre>", escape_html(b)));
        } else {
            if !html.is_empty() {
                html.push('\n');
            }
            let inner: Vec<String> = b.split('\n').map(|l| inline(l.trim())).collect();
            html.push_str(&format!("<p>{}</p>\n", inner.join("\n")));
        }
    }

    static SPLIT: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"(<pre[\s\S]*?</pre>|<code>[\s\S]*?</code>|<[^>]+>)").expect("split"));
    static FLOOR: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"#(\d+)([楼樓Ff])").expect("floor"));
    let mention_out = Regex::new(&format!("{prefix}@(user[0-9]{{1,6}})")).expect("mention out");
    let name_of = |ph: &str| users.get(ph[4..].parse::<usize>().unwrap_or(0).wrapping_sub(1)).cloned().unwrap_or_else(|| ph.to_string());
    let mut out = String::new();
    let mut last = 0;
    let text_part = |p: &str| {
        let q = mention_out
            .replace_all(p, |c: &Captures| {
                let u = name_of(&c[2]);
                format!("{}<a href=\"/{u}\" class=\"user-mention\" title=\"@{u}\"><i>@</i>{u}</a>", &c[1])
            })
            .into_owned();
        FLOOR.replace_all(&q, |c: &Captures| format!("<a href=\"#reply{0}\" class=\"at_floor\" data-floor=\"{0}\">#{0}{1}</a>", &c[1], &c[2])).into_owned()
    };
    for m in SPLIT.find_iter(&html) {
        out.push_str(&text_part(&html[last..m.start()]));
        let sep = m.as_str();
        if sep.starts_with("<pre") || sep.starts_with("<code") {
            out.push_str(&mention_out.replace_all(sep, |c: &Captures| format!("{}@{}", &c[1], name_of(&c[2]))));
        } else {
            out.push_str(sep);
        }
        last = m.end();
    }
    out.push_str(&text_part(&html[last..]));
    Some(out.trim().to_string())
}

#[cfg(test)]
mod tests {
    use super::markdown;

    #[test]
    fn subset() {
        assert_eq!(markdown(Some("hello **world**")).unwrap(), "<p>hello <strong>world</strong></p>");
        assert_eq!(markdown(Some("a `x<y` b")).unwrap(), "<p>a <code>x&lt;y</code> b</p>");
        assert_eq!(markdown(Some("hi @alice")).unwrap(), "<p>hi <a href=\"/alice\" class=\"user-mention\" title=\"@alice\"><i>@</i>alice</a></p>");
        assert_eq!(markdown(Some("see #3F")).unwrap(), "<p>see <a href=\"#reply3\" class=\"at_floor\" data-floor=\"3\">#3F</a></p>");
        assert_eq!(markdown(Some("  ")), None);
        assert_eq!(markdown(Some("<script>x</script> <b>y</b>")).unwrap(), "<p>x <b>y</b></p>");
    }
}
