package main

import (
	"regexp"
	"strconv"
	"strings"
	"unicode"
	"unicode/utf16"
)

// Small helpers that reproduce the Java and Spring behaviour the original depends on.

func isEmpty(v *string) bool { return v == nil || *v == "" }

// javaStringHash is String.hashCode(): over UTF-16 code units, with int32 overflow.
func javaStringHash(s string) int32 {
	var h int32
	for _, u := range utf16.Encode([]rune(s)) {
		h = 31*h + int32(u)
	}
	return h
}

// javaHashSetOrder is the iteration order of `new HashSet<>(list)` for strings (OpenJDK 11). The original builds an
// article's tags from a HashSet, so tags are stored and returned in HashMap bucket order, not request order.
func javaHashSetOrder(items []*string) []*string {
	var unique []*string
	seen := map[string]bool{}
	seenNull := false
	for _, x := range items {
		if x == nil {
			if !seenNull {
				seenNull = true
				unique = append(unique, nil)
			}
			continue
		}
		if !seen[*x] {
			seen[*x] = true
			unique = append(unique, x)
		}
	}
	wanted := max(int(float64(len(items))/0.75)+1, 16)
	n := 1
	for n < wanted {
		n <<= 1
	}
	buckets := make([][]*string, n)
	for _, x := range unique {
		var h int32
		if x != nil {
			h = javaStringHash(*x)
		}
		spread := h ^ int32(uint32(h)>>16)
		i := int(uint32(spread) & uint32(n-1))
		buckets[i] = append(buckets[i], x)
	}
	out := make([]*string, 0, len(unique))
	for _, b := range buckets {
		out = append(out, b...)
	}
	return out
}

var slugSeparators = regexp.MustCompile("[&|︰-ﾠ’” \t\n\x0B\f\r?,.]+")

// toSlug is Article.toSlug: lower case, then runs of `& | U+FE30..U+FFA0 ' " whitespace ? , .` become one dash.
func toSlug(title string) string {
	return slugSeparators.ReplaceAllString(strings.ToLower(title), "-")
}

var (
	hexInt = regexp.MustCompile(`^[+-]?(0[xX]|#)[0-9a-fA-F]+$`)
	decInt = regexp.MustCompile(`^[+-]?\d+$`)
)

// parseSpringInt is Spring's String to int conversion for `@RequestParam int`: all whitespace dropped, hex allowed,
// int32 range. ok is false where Spring answers 400.
func parseSpringInt(text string) (int, bool) {
	t := strings.Map(func(r rune) rune {
		if unicode.IsSpace(r) || r == '\uFEFF' {
			return -1
		}
		return r
	}, text)
	var v int64
	var err error
	switch {
	case hexInt.MatchString(t):
		neg := strings.HasPrefix(t, "-")
		digits := strings.TrimLeft(t, "+-")
		digits = strings.TrimPrefix(strings.TrimPrefix(strings.TrimPrefix(digits, "0x"), "0X"), "#")
		v, err = strconv.ParseInt(digits, 16, 64)
		if neg {
			v = -v
		}
	case decInt.MatchString(t):
		v, err = strconv.ParseInt(t, 10, 64)
	default:
		return 0, false
	}
	if err != nil || v < -2147483648 || v > 2147483647 {
		return 0, false
	}
	return int(v), true
}

const (
	localAtom = `[a-z0-9!#$%&'*+/=?^_` + "`" + `{|}~\x{0080}-\x{10FFFF}-]+`
	label     = `[a-z0-9\x{0080}-\x{10FFFF}](?:[a-z0-9\x{0080}-\x{10FFFF}-]{0,61}[a-z0-9\x{0080}-\x{10FFFF}])?`
)

var (
	emailLocal  = regexp.MustCompile(`(?i)^` + localAtom + `(\.` + localAtom + `)*$`)
	emailQuoted = regexp.MustCompile(`^"([^"\\]|\\.)*"$`)
	emailDomain = regexp.MustCompile(`(?i)^` + label + `(\.` + label + `)*$`)
	emailIPv4   = regexp.MustCompile(`^\[(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\]$`)
)

func utf16Len(s string) int { return len(utf16.Encode([]rune(s))) }

// isEmail is close to Hibernate Validator's @Email: null and empty are valid, `a@b` is valid, lengths in UTF-16 units.
func isEmail(v *string) bool {
	if v == nil || *v == "" {
		return true
	}
	at := strings.LastIndex(*v, "@")
	if at == -1 {
		return false
	}
	local, domain := (*v)[:at], (*v)[at+1:]
	if utf16Len(local) > 64 || utf16Len(domain) > 255 {
		return false
	}
	if !emailLocal.MatchString(local) && !emailQuoted.MatchString(local) {
		return false
	}
	if ip := emailIPv4.FindStringSubmatch(domain); ip != nil {
		for _, x := range ip[1:] {
			if n, _ := strconv.Atoi(x); n > 255 {
				return false
			}
		}
		return true
	}
	return emailDomain.MatchString(domain)
}

var bcryptPattern = regexp.MustCompile(`^\$2([ayb])?\$(\d\d)\$[./0-9A-Za-z]{53}`)

// looksLikeBcrypt is BCryptPasswordEncoder's check before it compares.
func looksLikeBcrypt(s *string) bool { return s != nil && bcryptPattern.MatchString(*s) }
