package main

// `$request->input()` as Laravel builds it before any controller runs: the body (JSON when the content type says so,
// otherwise a form) with the query's keys added where the body lacks them, after the global middleware `TrimStrings`
// and `ConvertEmptyStringsToNull` (rules input.01 to input.03 of packs/laravel-to-go).

import (
	"mime"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"unicode"
)

// isJSON is `Request::isJson()`: the content type contains `/json` or `+json`.
func isJSON(r *http.Request) bool {
	ct := r.Header.Get("Content-Type")
	return strings.Contains(ct, "/json") || strings.Contains(ct, "+json")
}

func urldecode(s string) string {
	u, err := url.QueryUnescape(s)
	if err != nil {
		// PHP's urldecode leaves a broken escape as it is
		u = strings.ReplaceAll(s, "+", " ")
		var b strings.Builder
		for i := 0; i < len(u); i++ {
			if u[i] == '%' && i+2 < len(u) {
				if n, err := strconv.ParseUint(u[i+1:i+3], 16, 8); err == nil {
					b.WriteByte(byte(n))
					i += 2
					continue
				}
			}
			b.WriteByte(u[i])
		}
		return b.String()
	}
	return u
}

// parseStr is PHP's `parse_str` (query strings and form bodies): `a[b][]=c` nests; in the top-level name `.` and a
// space become `_`.
func parseStr(s string) *Obj {
	out := newObj()
	for _, pair := range strings.Split(s, "&") {
		if pair == "" {
			continue
		}
		k, v, _ := strings.Cut(pair, "=")
		key := strings.TrimLeft(urldecode(k), " ")
		val := urldecode(v)
		if key == "" {
			continue
		}
		base, rest := key, ""
		if i := strings.IndexByte(key, '['); i >= 0 && strings.Contains(key[i:], "]") {
			base, rest = key[:i], key[i:]
		}
		base = strings.NewReplacer(".", "_", " ", "_").Replace(base)
		var segs []string
		for strings.HasPrefix(rest, "[") {
			end := strings.IndexByte(rest, ']')
			if end < 0 {
				break
			}
			segs = append(segs, rest[1:end])
			rest = rest[end+1:]
		}
		insertPath(out, base, segs, val)
	}
	return out
}

func insertPath(m *Obj, key string, segs []string, val any) {
	if len(segs) == 0 {
		m.Set(key, val)
		return
	}
	cur, _ := m.Get(key)
	inner, ok := cur.(*Obj)
	if !ok {
		inner = newObj()
		m.Set(key, inner)
	}
	k := segs[0]
	if k == "" {
		k = strconv.Itoa(nextIndex(inner))
	}
	insertPath(inner, k, segs[1:], val)
}

func nextIndex(m *Obj) int {
	n := -1
	for _, k := range m.Keys() {
		if i, err := strconv.Atoi(k); err == nil && i > n {
			n = i
		}
	}
	return n + 1
}

// jsonInput is `(array) json_decode($content, true)`: null and invalid JSON are empty, a list is keyed 0..n, a scalar
// is `[0 => scalar]`.
func jsonInput(raw []byte) *Obj {
	v, ok := decodeJSON(raw)
	if !ok {
		return newObj()
	}
	switch x := v.(type) {
	case *Obj:
		return x
	case []any:
		return listToObj(x)
	case nil:
		return newObj()
	default:
		return obj("0", x)
	}
}

func listToObj(a []any) *Obj {
	o := newObj()
	for i, x := range a {
		o.Set(strconv.Itoa(i), x)
	}
	return o
}

// trimSpace is `preg_replace('~^[\s\x{FEFF}]+|[\s\x{FEFF}]+$~u', '', $v)`; PHP's /u makes \s Unicode whitespace.
func trimSpace(s string) string {
	return strings.TrimFunc(s, func(r rune) bool { return unicode.IsSpace(r) || r == '\ufeff' })
}

var trimExcept = map[string]bool{"current_password": true, "password": true, "password_confirmation": true}

// clean is `TrimStrings` then `ConvertEmptyStringsToNull`, with `TransformsRequest`'s dotted keys: the except list
// matches `password`, not `user.password`.
func clean(v any, key string) any {
	join := func(k string) string {
		if key == "" {
			return k
		}
		return key + "." + k
	}
	switch x := v.(type) {
	case string:
		t := x
		if !trimExcept[key] {
			t = trimSpace(x)
		}
		if t == "" {
			return nil
		}
		return t
	case *Obj:
		o := newObj()
		for _, k := range x.Keys() {
			e, _ := x.Get(k)
			o.Set(k, clean(e, join(k)))
		}
		return o
	case []any:
		a := make([]any, len(x))
		for i, e := range x {
			a[i] = clean(e, join(strconv.Itoa(i)))
		}
		return a
	}
	return v
}

func cleanObj(o *Obj) *Obj { return clean(o, "").(*Obj) }

// input is the request's input: the body source (`json()`, the form, or the query for GET and HEAD) with the
// query's keys added where the body lacks them.
func input(r *http.Request, raw []byte) (all *Obj, query *Obj) {
	query = cleanObj(parseStr(r.URL.RawQuery))
	var body *Obj
	switch {
	case isJSON(r):
		body = cleanObj(jsonInput(raw))
	case r.Method == http.MethodGet || r.Method == http.MethodHead:
		body = query.Clone()
	default:
		mt, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type"))
		if strings.EqualFold(mt, "application/x-www-form-urlencoded") {
			body = cleanObj(parseStr(string(raw)))
		} else {
			body = newObj()
		}
	}
	for _, k := range query.Keys() {
		if _, ok := body.Get(k); !ok {
			v, _ := query.Get(k)
			body.Set(k, v)
		}
	}
	return body, query
}

// wrap is `Arr::wrap($request->input($key))`: null is empty, an array stays, a scalar is `[0 => scalar]`.
func wrap(v any, ok bool) *Obj {
	if !ok {
		return newObj()
	}
	switch x := v.(type) {
	case nil:
		return newObj()
	case *Obj:
		return x.Clone()
	case []any:
		return listToObj(x)
	default:
		return obj("0", x)
	}
}
