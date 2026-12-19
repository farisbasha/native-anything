package main

// A deliberately small port of the original's Markdown pipeline (Redcarpet, Rouge, html-pipeline filters, sanitize),
// the subset the Express and Axum ports of this original render (examples/api-rails-to-express/port/src/markdown.ts):
// paragraphs (a single newline stays a newline), strong, emphasis, strikethrough, inline code, links, bare URLs,
// mentions, floor links, fenced code without a language, HTML escaping, and allow-listed tags without attributes.
// Not covered (and not in the proof's corpus): headings, lists, tables, block quotes, images, attributes on raw HTML,
// a language on a fenced block, CJK spacing, Twemoji, video embeds.
//
// Go's regexp is RE2: no backreference, no lookahead. The four patterns of the subset that use them (inline code,
// strong, strikethrough, emphasis) are hand-written scanners that try the same positions in the same order as a
// backtracking engine; `\s` is Unicode White_Space, as in the JavaScript and Rust patterns (rule markdown.01).

import (
	"fmt"
	"regexp"
	"strconv"
	"strings"
	"unicode"
	"unicode/utf8"
)

// ws is the Unicode White_Space set (`\s` of the JavaScript and Rust patterns); Go's `\s` is ASCII only.
const ws = `\t\n\v\f\r \x{85}\x{a0}\x{1680}\x{2000}-\x{200a}\x{2028}\x{2029}\x{202f}\x{205f}\x{3000}`

const loginChars = `A-Za-z0-9\-_.`

func escapeHTML(s string) string {
	return strings.NewReplacer("&", "&amp;", "<", "&lt;", ">", "&gt;", `"`, "&quot;").Replace(s)
}

var allowedTags = map[string]bool{}

func init() {
	for _, t := range strings.Fields("p br img h1 h2 h3 h4 h5 h6 blockquote pre code b i del strong em table tr td tbody th strike u a ul ol li span hr sub sup") {
		allowedTags[t] = true
	}
}

var (
	reExternal   = regexp.MustCompile(`^[A-Za-z][A-Za-z0-9+.-]*://([^/:?#]*)`)
	reBad        = regexp.MustCompile(`[^A-Za-z0-9_:@/\-~,$!.=?&#+|%]+`)
	reLink       = regexp.MustCompile(`\[([^\]]*)\]\(([^)` + ws + `]*)(?:[` + ws + `]+"([^"]*)")?\)`)
	reAuto       = regexp.MustCompile(`(^|[` + ws + `(])(https?://[^` + ws + `<]+)`)
	reTag        = regexp.MustCompile(`<(/?)([A-Za-z][A-Za-z0-9]*)([` + ws + `][^>]*)?>`)
	rePH1        = regexp.MustCompile("\x01([0-9]+)\x01")
	rePH0        = regexp.MustCompile("\x00([0-9]+)\x00")
	reOpen       = regexp.MustCompile("^```[" + ws + "]*([^" + ws + "]*)[" + ws + "]*$")
	reClose      = regexp.MustCompile("^```[" + ws + "]*$")
	reSplit      = regexp.MustCompile(`(<pre[\s\S]*?</pre>|<code>[\s\S]*?</code>|<[^>]+>)`)
	reFloor      = regexp.MustCompile(`#(\p{Nd}+)([楼樓Ff])`)
	mdPrefix     = `(^|[^` + loginChars + `!#/$%&*@\x{FF20}])`
	reMentionIn  = regexp.MustCompile(mdPrefix + `@([` + loginChars + `]{1,20})`)
	reMentionOut = regexp.MustCompile(mdPrefix + `@(user[0-9]{1,6})`)
)

func isExternal(link string) bool {
	safe := strings.SplitN(link, "?", 2)[0]
	m := reExternal.FindStringSubmatch(safe)
	return m != nil && m[1] != "" && strings.ToLower(m[1]) != siteDomain()
}

func autolink(url string) string {
	bad := reBad.FindString(url)
	link := url
	if bad != "" {
		link = strings.Join(strings.Split(url, bad), "")
	}
	return fmt.Sprintf(`<a href="%s" rel="nofollow" target="_blank">%s</a>%s`, link, link, bad)
}

// replaceSub is Rust's `replace_all` with a closure over the groups; a group that did not take part is absent.
func replaceSub(re *regexp.Regexp, s string, f func(g []string, has []bool) string) string {
	var b strings.Builder
	last := 0
	for _, m := range re.FindAllStringSubmatchIndex(s, -1) {
		g := make([]string, len(m)/2)
		has := make([]bool, len(m)/2)
		for i := range g {
			if m[2*i] >= 0 {
				g[i], has[i] = s[m[2*i]:m[2*i+1]], true
			}
		}
		b.WriteString(s[last:m[0]])
		b.WriteString(f(g, has))
		last = m[1]
	}
	b.WriteString(s[last:])
	return b.String()
}

// replaceCode is "(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)": a run of n backticks, content that starts and ends with
// another character, then a run of exactly n backticks.
func replaceCode(s string, f func(content string) string) string {
	var b strings.Builder
	last, i := 0, 0
	for i < len(s) {
		if s[i] != '`' {
			i++
			continue
		}
		n := 0
		for i+n < len(s) && s[i+n] == '`' {
			n++
		}
		c := i + n
		end := -1
		for j := c; j < len(s); j++ {
			if s[j] == '`' {
				continue
			}
			m := 0
			for j+1+m < len(s) && s[j+1+m] == '`' {
				m++
			}
			if m == n {
				b.WriteString(s[last:i])
				b.WriteString(f(s[c : j+1]))
				end = j + 1 + m
				break
			}
		}
		if end < 0 {
			i++
			continue
		}
		last, i = end, end
	}
	b.WriteString(s[last:])
	return b.String()
}

func runeAt(s string, i int) (rune, int) { return utf8.DecodeRuneInString(s[i:]) }

// replacePair is `\*\*(?=\S)([\s\S]*?\S)\*\*` (and the same with `~~`): the shortest content that starts and ends
// with a non-space character.
func replacePair(s, delim string, f func(content string) string) string {
	var b strings.Builder
	last, i := 0, 0
	for i < len(s) {
		if !strings.HasPrefix(s[i:], delim) {
			i++
			continue
		}
		c := i + len(delim)
		end := -1
		if c < len(s) {
			if r, _ := runeAt(s, c); !unicode.IsSpace(r) {
				for k := c; k < len(s); {
					r, sz := runeAt(s, k)
					if !unicode.IsSpace(r) && strings.HasPrefix(s[k+sz:], delim) {
						b.WriteString(s[last:i])
						b.WriteString(f(s[c : k+sz]))
						end = k + sz + len(delim)
						break
					}
					k += sz
				}
			}
		}
		if end < 0 {
			i++
			continue
		}
		last, i = end, end
	}
	b.WriteString(s[last:])
	return b.String()
}

func wordOrStar(c byte) bool {
	return c == '_' || c == '*' || (c >= '0' && c <= '9') || (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z')
}

// emAt tries `\*(?=\S)([^*]*?\S)\*(?![A-Za-z0-9_*])` at position at: the content and the end of the match.
func emAt(s string, at int) (string, int, bool) {
	if at >= len(s) || s[at] != '*' {
		return "", 0, false
	}
	c := at + 1
	if c >= len(s) {
		return "", 0, false
	}
	if r, _ := runeAt(s, c); unicode.IsSpace(r) {
		return "", 0, false
	}
	for k := c; k < len(s); {
		r, sz := runeAt(s, k)
		e := k + sz
		if !unicode.IsSpace(r) && e < len(s) && s[e] == '*' && (e+1 == len(s) || !wordOrStar(s[e+1])) {
			return s[c:e], e + 1, true
		}
		if r == '*' {
			break
		}
		k = e
	}
	return "", 0, false
}

// replaceEm is `(^|[^A-Za-z0-9_*])\*(?=\S)([^*]*?\S)\*(?![A-Za-z0-9_*])`: `^` is tried before the class.
func replaceEm(s string) string {
	var b strings.Builder
	last, i := 0, 0
	for i < len(s) {
		_, sz := runeAt(s, i)
		prefix, content, end, ok := "", "", 0, false
		if i == 0 {
			content, end, ok = emAt(s, 0)
		}
		if !ok && !wordOrStar(s[i]) {
			content, end, ok = emAt(s, i+sz)
			prefix = s[i : i+sz]
		}
		if !ok {
			i += sz
			continue
		}
		b.WriteString(s[last:i])
		b.WriteString(prefix + "<em>" + content + "</em>")
		last, i = end, end
	}
	b.WriteString(s[last:])
	return b.String()
}

func inline(src string) string {
	codes := []string{}
	t := replaceCode(src, func(content string) string {
		codes = append(codes, "<code>"+escapeHTML(strings.TrimSpace(content))+"</code>")
		return fmt.Sprintf("\x00%d\x00", len(codes)-1)
	})
	links := []string{}
	keep := func(html string) string {
		links = append(links, html)
		return fmt.Sprintf("\x01%d\x01", len(links)-1)
	}
	t = replaceSub(reLink, t, func(g []string, has []bool) string {
		content := inline(g[1])
		url := g[2]
		title := g[3]
		if isExternal(url) {
			return keep(fmt.Sprintf(`<a href="%s" rel="nofollow" target="_blank" title="%s">%s</a>`, escapeHTML(url), title, content))
		}
		return keep(fmt.Sprintf(`<a href="%s" title="%s">%s</a>`, escapeHTML(url), title, content))
	})
	t = replaceSub(reAuto, t, func(g []string, _ []bool) string { return g[1] + keep(autolink(g[2])) })
	t = replaceSub(reTag, t, func(g []string, has []bool) string {
		name := strings.ToLower(g[2])
		if allowedTags[name] && !has[3] {
			return keep("<" + g[1] + name + ">")
		}
		return ""
	})
	t = strings.ReplaceAll(escapeHTML(t), "&quot;", `"`)
	t = replacePair(t, "**", func(c string) string { return "<strong>" + c + "</strong>" })
	t = replacePair(t, "~~", func(c string) string { return "<del>" + c + "</del>" })
	t = replaceEm(t)
	t = replaceSub(rePH1, t, func(g []string, _ []bool) string {
		n, _ := strconv.Atoi(g[1])
		if n < len(links) {
			return links[n]
		}
		return g[0]
	})
	t = replaceSub(rePH0, t, func(g []string, _ []bool) string {
		n, _ := strconv.Atoi(g[1])
		if n < len(codes) {
			return codes[n]
		}
		return g[0]
	})
	return t
}

func leadingIndent(l string) int { return len(l) - len(strings.TrimLeft(l, " \t")) }

func stripHeredoc(code string) string {
	indent := -1
	for _, l := range strings.Split(code, "\n") {
		if strings.TrimSpace(l) == "" {
			continue
		}
		if n := leadingIndent(l); indent < 0 || n < indent {
			indent = n
		}
	}
	if indent <= 0 {
		return code
	}
	lines := strings.Split(code, "\n")
	for i, l := range lines {
		n := leadingIndent(l)
		if n > indent {
			n = indent
		}
		lines[i] = l[n:]
	}
	return strings.Join(lines, "\n")
}

// markdown is `Homeland::Markdown.call`; nil for a blank body.
func markdown(v any) any {
	text, ok := v.(string)
	if !ok || strings.TrimSpace(text) == "" {
		return nil
	}
	users := []string{}
	norm := replaceSub(reMentionIn, text, func(g []string, _ []bool) string {
		users = append(users, g[2])
		return fmt.Sprintf("%s@user%d", g[1], len(users))
	})
	norm = strings.ReplaceAll(strings.ReplaceAll(norm, "\r\n", "\n"), "\r", "\n")
	lines := strings.Split(norm, "\n")
	type block struct {
		code bool
		text string
	}
	blocks := []block{}
	para := []string{}
	flush := func() {
		if len(para) > 0 {
			blocks = append(blocks, block{false, strings.Join(para, "\n")})
			para = para[:0]
		}
	}
	for i := 0; i < len(lines); i++ {
		switch {
		case reOpen.MatchString(lines[i]):
			flush()
			body := []string{}
			for i++; i < len(lines) && !reClose.MatchString(lines[i]); i++ {
				body = append(body, lines[i])
			}
			joined := strings.Join(body, "\n")
			if len(body) > 0 {
				joined += "\n"
			}
			blocks = append(blocks, block{true, stripHeredoc(joined)})
		case strings.TrimSpace(lines[i]) == "":
			flush()
		default:
			para = append(para, lines[i])
		}
	}
	flush()

	var html strings.Builder
	for _, b := range blocks {
		if b.code {
			html.WriteString(`<pre class="highlight plaintext"><code>` + escapeHTML(b.text) + `</code></pre>`)
			continue
		}
		if html.Len() > 0 {
			html.WriteByte('\n')
		}
		parts := strings.Split(b.text, "\n")
		for i, l := range parts {
			parts[i] = inline(strings.TrimSpace(l))
		}
		html.WriteString("<p>" + strings.Join(parts, "\n") + "</p>\n")
	}

	nameOf := func(ph string) string {
		n, err := strconv.Atoi(ph[4:])
		if err != nil || n < 1 || n > len(users) {
			return ph
		}
		return users[n-1]
	}
	textPart := func(p string) string {
		q := replaceSub(reMentionOut, p, func(g []string, _ []bool) string {
			u := nameOf(g[2])
			return fmt.Sprintf(`%s<a href="/%s" class="user-mention" title="@%s"><i>@</i>%s</a>`, g[1], u, u, u)
		})
		return replaceSub(reFloor, q, func(g []string, _ []bool) string {
			return fmt.Sprintf(`<a href="#reply%s" class="at_floor" data-floor="%s">#%s%s</a>`, g[1], g[1], g[1], g[2])
		})
	}
	h := html.String()
	var out strings.Builder
	last := 0
	for _, m := range reSplit.FindAllStringIndex(h, -1) {
		out.WriteString(textPart(h[last:m[0]]))
		sep := h[m[0]:m[1]]
		if strings.HasPrefix(sep, "<pre") || strings.HasPrefix(sep, "<code") {
			out.WriteString(replaceSub(reMentionOut, sep, func(g []string, _ []bool) string { return g[1] + "@" + nameOf(g[2]) }))
		} else {
			out.WriteString(sep)
		}
		last = m[1]
	}
	out.WriteString(textPart(h[last:]))
	return strings.TrimSpace(out.String())
}
