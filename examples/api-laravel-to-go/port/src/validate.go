package main

// The parts of Laravel 9.17's validator the original's form requests use, with the English messages of
// `lang/en/validation.php`. Kept from `Illuminate\Validation\Validator` (rules valid.01 to valid.08):
//
//   - a rule runs only when the attribute is present or the rule is implicit (`required*`); a blank string runs only
//     implicit rules; `sometimes` skips an absent attribute; `nullable` skips null
//   - `unique` does not run once the attribute has a message (`hasNotFailedPreviousRuleIfPresenceRule`)
//   - after a failed implicit rule the attribute's other rules are skipped (`shouldStopValidating`)
//   - a message is added once per attribute (`MessageBag::isUnique`)
//   - `max` and `min` measure numbers with a numeric rule, arrays by count, anything else by `mb_strlen`; the message
//     is chosen by the attribute's rules (`getAttributeType`)

import (
	"context"
	"database/sql"
	_ "embed"
	"fmt"
	"regexp"
	"strconv"
	"strings"
	"unicode"
)

type ruleKind int

const (
	rRequired ruleKind = iota
	rRequiredWith
	rRequiredWithoutAll
	rSometimes
	rNullable
	rString
	rArray
	rInteger
	rEmail
	rURL
	rMax
	rMin
	rRegex
	rUnique
	rPasswordMin
)

type rule struct {
	kind   ruleKind
	n      float64        // max, min, password min
	others []string       // required_with, required_without_all
	re     *regexp.Regexp // regex
	table  string         // unique
	column string
	ignore *int64
}

func (r rule) implicit() bool {
	return r.kind == rRequired || r.kind == rRequiredWith || r.kind == rRequiredWithoutAll
}

type fieldRules struct {
	pattern string
	rules   []rule
}

// fieldErrors keeps the attributes in the order the rules ran (a Go map would sort them when encoded).
type fieldErrors struct {
	keys []string
	msgs map[string][]string
}

func (e *fieldErrors) add(attr string, msgs []string) {
	if e.msgs == nil {
		e.msgs = map[string][]string{}
	}
	e.keys = append(e.keys, attr)
	e.msgs[attr] = msgs
}

func (e *fieldErrors) empty() bool { return len(e.keys) == 0 }

// displayName is `str_replace('_', ' ', Str::snake($attribute))`: `tagList.0` is `tag list.0`.
func displayName(attr string) string {
	// Str::snake: ucwords, drop whitespace, `_` before every character that precedes an upper-case letter, lower case
	rs := []rune(attr)
	var b strings.Builder
	for i, r := range rs {
		if unicode.IsSpace(r) {
			continue
		}
		b.WriteRune(unicode.ToLower(r))
		if i+1 < len(rs) && unicode.IsUpper(rs[i+1]) {
			b.WriteByte('_')
		}
	}
	return strings.ReplaceAll(b.String(), "_", " ")
}

func getPath(data any, path []string) (any, bool) {
	cur := data
	for _, p := range path {
		switch x := cur.(type) {
		case *Obj:
			v, ok := x.Get(p)
			if !ok {
				return nil, false
			}
			cur = v
		case []any:
			i, err := strconv.Atoi(p)
			if err != nil || i < 0 || i >= len(x) {
				return nil, false
			}
			cur = x[i]
		default:
			return nil, false
		}
	}
	return cur, true
}

// phpTrim is PHP's `trim()` character set.
func phpTrim(s string) string { return strings.Trim(s, " \t\n\r\x00\x0b") }

// filled is `validateRequired`: not null, not a blank string, not an empty array.
func filled(v any, ok bool) bool {
	if !ok {
		return false
	}
	switch x := v.(type) {
	case nil:
		return false
	case string:
		return phpTrim(x) != ""
	case []any:
		return len(x) > 0
	case *Obj:
		return x.Len() > 0
	}
	return true
}

// expand turns `tagList.*` into the attribute paths the data has.
func expand(data any, pattern string) [][]string {
	paths := [][]string{{}}
	for _, seg := range strings.Split(pattern, ".") {
		var next [][]string
		for _, p := range paths {
			if seg != "*" {
				next = append(next, append(append([]string{}, p...), seg))
				continue
			}
			v, _ := getPath(data, p)
			switch x := v.(type) {
			case *Obj:
				for _, k := range x.Keys() {
					next = append(next, append(append([]string{}, p...), k))
				}
			case []any:
				for i := range x {
					next = append(next, append(append([]string{}, p...), strconv.Itoa(i)))
				}
			}
		}
		paths = next
	}
	return paths
}

// emailRe stands in for egulias RFCValidation (not the same grammar: quoted local parts and comments are not covered).
var emailRe = regexp.MustCompile("^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*$")

//go:embed url.regex
var urlPattern string

// urlRe is the pattern of `validateUrl` (Laravel 9.17, from Symfony's UrlValidator), copied from the vendor folder.
// PHP compiles it with `ixu`; Go's regexp has no `x`, so whitespace and `#` comments are removed here (valid.07).
var urlRe = regexp.MustCompile(`(?i)^` + flattenExtended(urlPattern) + `\n?\z`)

// flattenExtended removes what PCRE's `x` flag ignores: whitespace and `#` comments outside a character class.
func flattenExtended(p string) string {
	var b strings.Builder
	inClass := false
	for i := 0; i < len(p); i++ {
		c := p[i]
		switch {
		case c == '\\' && i+1 < len(p):
			b.WriteByte(c)
			b.WriteByte(p[i+1])
			i++
		case inClass:
			if c == ']' {
				inClass = false
			}
			b.WriteByte(c)
		case c == '[':
			inClass = true
			b.WriteByte(c)
		case c == '#':
			for i < len(p) && p[i] != '\n' {
				i++
			}
		case c == ' ' || c == '\t' || c == '\n' || c == '\r':
		default:
			b.WriteByte(c)
		}
	}
	return b.String()
}

// flatFirst: `Builder::where($column, '=', $array)` binds the first scalar of the flattened array.
func flatFirst(v any) (string, bool) {
	switch x := v.(type) {
	case nil:
		return "", false
	case []any:
		for _, e := range x {
			if s, ok := flatFirst(e); ok {
				return s, true
			}
		}
		return "", false
	case *Obj:
		for _, k := range x.Keys() {
			e, _ := x.Get(k)
			if s, ok := flatFirst(e); ok {
				return s, true
			}
		}
		return "", false
	}
	return phpString(v), true
}

func taken(ctx context.Context, db *sql.DB, r rule, v any) (bool, error) {
	s, ok := flatFirst(v)
	if !ok {
		return false, nil
	}
	var n int64
	var err error
	if r.ignore != nil {
		q := fmt.Sprintf(`select count(*) as aggregate from "%s" where "%s" = $1 and "id" <> $2`, r.table, r.column)
		err = db.QueryRowContext(ctx, q, s, *r.ignore).Scan(&n)
	} else {
		q := fmt.Sprintf(`select count(*) as aggregate from "%s" where "%s" = $1`, r.table, r.column)
		err = db.QueryRowContext(ctx, q, s).Scan(&n)
	}
	return n > 0, err
}

func fmtNum(n float64) string { return strconv.FormatFloat(n, 'f', -1, 64) }

// validate runs the rules over the data; it returns the messages by attribute and `validated()`.
func validate(ctx context.Context, db *sql.DB, data *Obj, rules []fieldRules) (*fieldErrors, *Obj, error) {
	errs := &fieldErrors{}
	validated := newObj()
	for _, fr := range rules {
		has := func(k ruleKind) bool {
			for _, r := range fr.rules {
				if r.kind == k {
					return true
				}
			}
			return false
		}
		numeric, array, sometimes, nullable := has(rInteger), has(rArray), has(rSometimes), has(rNullable)
		hasImplicit := has(rRequired) || has(rRequiredWith) || has(rRequiredWithoutAll)
		kind := "string"
		if numeric {
			kind = "numeric"
		} else if array {
			kind = "array"
		}
		for _, path := range expand(data, fr.pattern) {
			attr := strings.Join(path, ".")
			value, present := getPath(data, path)
			shown := displayName(attr)
			var msgs []string
			add := func(m string) {
				for _, x := range msgs {
					if x == m {
						return
					}
				}
				msgs = append(msgs, m)
			}
			for _, r := range fr.rules {
				if r.kind == rSometimes || r.kind == rNullable {
					continue
				}
				implicit := r.implicit()
				if s, isStr := value.(string); present && isStr && phpTrim(s) == "" {
					if !implicit {
						continue
					}
				} else if !present && !implicit {
					continue
				}
				if sometimes && !present {
					continue
				}
				if !implicit && nullable && present && value == nil {
					continue
				}
				if r.kind == rUnique && len(msgs) > 0 {
					continue
				}
				failed := ""
				switch r.kind {
				case rRequired:
					if !filled(value, present) {
						failed = fmt.Sprintf("The %s field is required.", shown)
					}
				case rRequiredWith, rRequiredWithoutAll:
					any, all := false, true
					names := make([]string, len(r.others))
					for i, o := range r.others {
						ov, ook := data.Get(o)
						f := filled(ov, ook)
						any = any || f
						all = all && !f
						names[i] = displayName(o)
					}
					if r.kind == rRequiredWith && any && !filled(value, present) {
						failed = fmt.Sprintf("The %s field is required when %s is present.", shown, strings.Join(names, " / "))
					}
					if r.kind == rRequiredWithoutAll && all && !filled(value, present) {
						failed = fmt.Sprintf("The %s field is required when none of %s are present.", shown, strings.Join(names, " / "))
					}
				case rString:
					if _, ok := value.(string); !ok {
						failed = fmt.Sprintf("The %s must be a string.", shown)
					}
				case rArray:
					switch value.(type) {
					case []any, *Obj:
					default:
						failed = fmt.Sprintf("The %s must be an array.", shown)
					}
				case rInteger:
					if _, ok := filterInt(value); !ok {
						failed = fmt.Sprintf("The %s must be an integer.", shown)
					}
				case rEmail:
					if s, ok := value.(string); !ok || !emailRe.MatchString(s) {
						failed = fmt.Sprintf("The %s must be a valid email address.", shown)
					}
				case rURL:
					if s, ok := value.(string); !ok || !urlRe.MatchString(s) {
						failed = fmt.Sprintf("The %s must be a valid URL.", shown)
					}
				case rMax:
					if size(value, numeric) > r.n {
						switch kind {
						case "numeric":
							failed = fmt.Sprintf("The %s must not be greater than %s.", shown, fmtNum(r.n))
						case "array":
							failed = fmt.Sprintf("The %s must not have more than %s items.", shown, fmtNum(r.n))
						default:
							failed = fmt.Sprintf("The %s must not be greater than %s characters.", shown, fmtNum(r.n))
						}
					}
				case rMin:
					if size(value, numeric) < r.n {
						switch kind {
						case "numeric":
							failed = fmt.Sprintf("The %s must be at least %s.", shown, fmtNum(r.n))
						case "array":
							failed = fmt.Sprintf("The %s must have at least %s items.", shown, fmtNum(r.n))
						default:
							failed = fmt.Sprintf("The %s must be at least %s characters.", shown, fmtNum(r.n))
						}
					}
				case rRegex:
					ok := false
					if _, isStr := value.(string); isStr || isNumeric(value) {
						ok = r.re.MatchString(phpString(value))
					}
					if !ok {
						failed = fmt.Sprintf("The %s format is invalid.", shown)
					}
				case rUnique:
					t, err := taken(ctx, db, r, value)
					if err != nil {
						return nil, nil, err
					}
					if t {
						failed = fmt.Sprintf("The %s has already been taken.", shown)
					}
				case rPasswordMin:
					// Password::min(n) runs its own validator with `string|min:n` and adds each of its messages
					if _, ok := value.(string); !ok {
						add(fmt.Sprintf("The %s must be a string.", shown))
					}
					if size(value, false) < r.n {
						failed = fmt.Sprintf("The %s must be at least %s characters.", shown, fmtNum(r.n))
					}
				}
				if failed != "" {
					add(failed)
					if hasImplicit && implicit {
						break
					}
				}
			}
			if len(msgs) > 0 {
				errs.add(attr, msgs)
			}
			if present && len(path) == 1 {
				validated.Set(attr, value)
			}
		}
	}
	return errs, validated, nil
}
