package main

// `Str::slug($title)` (Laravel 9.17): `Str::ascii` (voku/portable-ascii), `_` to `-`, `@` to `-at-`, lower case, drop
// everything but `-`, letters, numbers and whitespace, collapse runs of `-` and whitespace, trim `-` (rule
// valid.09). The transliteration here is partial: NFKD without combining marks plus a few Latin letters; a letter
// voku maps and this table does not is dropped (not covered by the proof).

import (
	"regexp"
	"strings"
	"unicode"

	"golang.org/x/text/unicode/norm"
)

var (
	slugDrop = regexp.MustCompile(`[^-\pL\pN\s]+`)
	slugRuns = regexp.MustCompile(`[-\s]+`)
	slugLatin = strings.NewReplacer("ß", "ss", "Æ", "AE", "æ", "ae", "Ø", "O", "ø", "o", "Œ", "OE", "œ", "oe",
		"Đ", "D", "đ", "d", "Ł", "L", "ł", "l", "Þ", "TH", "þ", "th", "Ð", "D", "ð", "d")
)

func asciiOnly(s string) string {
	var b strings.Builder
	for _, r := range norm.NFKD.String(slugLatin.Replace(s)) {
		if unicode.Is(unicode.Mn, r) || r > unicode.MaxASCII {
			continue
		}
		b.WriteRune(r)
	}
	return b.String()
}

func slugify(title string) string {
	s := asciiOnly(title)
	s = regexp.MustCompile(`_+`).ReplaceAllString(s, "-")
	s = strings.ReplaceAll(s, "@", "-at-")
	s = slugDrop.ReplaceAllString(strings.ToLower(s), "")
	s = slugRuns.ReplaceAllString(s, "-")
	return strings.Trim(s, "-")
}
