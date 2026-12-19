package main

// `params` of a Rails request: the query string (Rack's nested parser), then the body (JSON for the JSON types, a
// form for `application/x-www-form-urlencoded`), then the route's own parameters. A JSON body that does not parse is
// `ActionDispatch::Http::Parameters::ParseError` (the 400 page); a JSON value that is not an object goes to `_json`.
// Read from the raw query and body: `url.ParseQuery` and `ParseForm` know nothing of `a[b]=c` and drop what they
// cannot decode (rule routing.02).

import (
	"strings"
	"unicode/utf8"
)

func unhex(c byte) (byte, bool) {
	switch {
	case c >= '0' && c <= '9':
		return c - '0', true
	case c >= 'a' && c <= 'f':
		return c - 'a' + 10, true
	case c >= 'A' && c <= 'F':
		return c - 'A' + 10, true
	}
	return 0, false
}

// percentDecode keeps a `%` that starts no valid escape, as Rack does.
func percentDecode(s string) []byte {
	out := make([]byte, 0, len(s))
	for i := 0; i < len(s); i++ {
		if s[i] == '%' && i+2 < len(s) {
			h, ok1 := unhex(s[i+1])
			l, ok2 := unhex(s[i+2])
			if ok1 && ok2 {
				out = append(out, h<<4|l)
				i += 2
				continue
			}
		}
		out = append(out, s[i])
	}
	return out
}

// lossy is `String::from_utf8_lossy`: invalid bytes become U+FFFD.
func lossy(b []byte) string {
	if utf8.Valid(b) {
		return string(b)
	}
	return strings.ToValidUTF8(string(b), "�")
}

func unescape(s string) string { return lossy(percentDecode(strings.ReplaceAll(s, "+", " "))) }

// parseQuery: `a[]=1&a[]=2` is an Array, `a[b]=c` a Hash, a repeated plain key keeps the last value.
func parseQuery(s string) *Obj {
	out := NewObj()
	for _, pair := range strings.Split(s, "&") {
		if pair == "" {
			continue
		}
		k, v, _ := strings.Cut(pair, "=")
		key := unescape(k)
		val := unescape(v)
		base, rest := key, ""
		if i := strings.IndexByte(key, '['); i > 0 {
			base, rest = key[:i], key[i:]
		}
		segs := []string{}
		for strings.HasPrefix(rest, "[") {
			end := strings.IndexByte(rest[1:], ']')
			if end < 0 {
				break
			}
			segs = append(segs, rest[1:1+end])
			rest = rest[end+2:]
		}
		insertParam(out, base, segs, val)
	}
	return out
}

func insertParam(m *Obj, key string, segs []string, val any) {
	if len(segs) == 0 {
		m.Set(key, val)
		return
	}
	if segs[0] == "" {
		a, ok := m.V(key).([]any)
		if !ok {
			a = make([]any, 0)
		}
		if len(segs) == 1 {
			a = append(a, val)
		} else {
			inner := NewObj()
			insertParam(inner, segs[1], segs[2:], val)
			a = append(a, inner)
		}
		m.Set(key, a)
		return
	}
	o, ok := m.V(key).(*Obj)
	if !ok {
		o = NewObj()
		m.Set(key, o)
	}
	insertParam(o, segs[0], segs[1:], val)
}

func buildParams(query, contentType string, body []byte, route [][2]string) (*Obj, error) {
	params := parseQuery(query)
	ty := strings.ToLower(strings.TrimSpace(strings.SplitN(contentType, ";", 2)[0]))
	text := lossy(body)
	switch ty {
	case "application/json", "text/x-json", "application/jsonrequest":
		if strings.TrimSpace(text) != "" {
			v, err := parseJSON(text)
			if err != nil {
				return nil, badRequest()
			}
			if o, ok := v.(*Obj); ok {
				for _, k := range o.Keys() {
					params.Set(k, o.V(k))
				}
			} else {
				params.Set("_json", v)
			}
		}
	case "application/x-www-form-urlencoded":
		form := parseQuery(text)
		for _, k := range form.Keys() {
			params.Set(k, form.V(k))
		}
	}
	for _, kv := range route {
		params.Set(kv[0], kv[1])
	}
	return params, nil
}
