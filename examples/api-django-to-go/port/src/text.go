// Text rules of the original: pydantic's `validate_email` (email-validator 2.1, no deliverability check), Django's
// `slugify` and the random slug suffix of `Article.save()`.
package main

import (
	"crypto/rand"
	"encoding/hex"
	"regexp"
	"strings"
	"unicode"
	"unicode/utf8"

	"golang.org/x/text/unicode/norm"
)

const atext = "!#$%&'*+-/=?^_`{|}~"

func localOK(local string) bool {
	if local == "" || utf8.RuneCountInString(local) > 64 || strings.HasPrefix(local, ".") ||
		strings.HasSuffix(local, ".") || strings.Contains(local, "..") {
		return false
	}
	for _, c := range local {
		ascii := c < utf8.RuneSelf
		if ascii && (c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' || c >= '0' && c <= '9' || c == '.' ||
			strings.ContainsRune(atext, c)) {
			continue
		}
		if !ascii && !unicode.IsControl(c) && !unicode.IsSpace(c) {
			continue
		}
		return false
	}
	return true
}

// special-use domain names email-validator refuses outside a test environment
var specialUse = []string{"arpa", "invalid", "local", "localhost", "onion", "test"}

func domainOK(domain string) bool {
	if domain == "" || len(domain) > 253 || strings.HasPrefix(domain, ".") || strings.HasSuffix(domain, ".") {
		return false
	}
	labels := strings.Split(domain, ".")
	if len(labels) < 2 { // "It should have a period."
		return false
	}
	for _, l := range labels {
		if l == "" || len(l) > 63 || strings.HasPrefix(l, "-") || strings.HasSuffix(l, "-") {
			return false
		}
		for _, c := range l {
			if c < utf8.RuneSelf {
				if !(c >= 'a' && c <= 'z' || c >= '0' && c <= '9' || c == '-') {
					return false
				}
			} else if !unicode.IsLetter(c) && !unicode.IsDigit(c) {
				return false
			}
		}
	}
	if strings.Trim(labels[len(labels)-1], "0123456789") == "" {
		return false
	}
	for _, s := range specialUse {
		if domain == s || strings.HasSuffix(domain, "."+s) {
			return false
		}
	}
	return true
}

// pydantic's "pretty" form `Name <address>`: only the address is validated.
var prettyEmail = regexp.MustCompile(`^\s*(?:[^<>"]*|"[^"]*")\s*<(.+)>\s*$`)

// validEmail is `validate_email(v)[1]` of the schemas' `valid_email`: the normalised address (local part NFC, domain
// lower case), or false for `is invalid` (ninja.04).
func validEmail(v string) (string, bool) {
	if m := prettyEmail.FindStringSubmatch(v); m != nil {
		v = m[1]
	}
	v = strings.TrimFunc(v, unicode.IsSpace)
	at := strings.LastIndexByte(v, '@')
	if at < 0 {
		return "", false
	}
	local, domain := v[:at], strings.ToLower(v[at+1:])
	if strings.Contains(local, "@") {
		return "", false
	}
	local = norm.NFC.String(local)
	if !localOK(local) || !domainOK(domain) || len(local)+1+len(domain) > 254 {
		return "", false
	}
	return local + "@" + domain, true
}

// slugify is `django.utils.text.slugify` without allow_unicode: NFKD to ASCII, lower case, drop what is not a word
// character, whitespace or hyphen, runs of hyphens and whitespace become one hyphen, `-` and `_` stripped at both ends.
func slugify(value string) string {
	var ascii strings.Builder
	for _, c := range norm.NFKD.String(value) {
		if c < utf8.RuneSelf {
			ascii.WriteRune(unicode.ToLower(c))
		}
	}
	isSpace := func(c rune) bool { return c == ' ' || c == '\t' || c == '\n' || c == '\r' || c == '\f' || c == '\v' }
	var out strings.Builder
	run := false
	for _, c := range ascii.String() {
		word := c >= 'a' && c <= 'z' || c >= '0' && c <= '9' || c == '_'
		switch {
		case c == '-' || isSpace(c):
			if !run {
				out.WriteByte('-')
			}
			run = true
		case word:
			out.WriteRune(c)
			run = false
		}
	}
	return strings.Trim(out.String(), "-_")
}

// slugSuffix is `uuid.uuid4().hex[:8]`: eight random hex digits.
func slugSuffix() string {
	b := make([]byte, 4)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}
