package main

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"
	"unicode"
)

// HTTPFail is what Spring answers when it stops a request: a status, optional headers and an optional body.
// bootError marks Spring Boot's JSON error page (BasicErrorController), which is rendered with the request path.
type HTTPFail struct {
	Status    int
	Body      any
	Headers   map[string]string
	bootError bool
}

func (e *HTTPFail) Error() string { return "HTTP " + strconv.Itoa(e.Status) }

// bootError is `response.sendError(status)`: the container renders Spring Boot's error JSON.
func bootError(status int) *HTTPFail { return &HTTPFail{Status: status, bootError: true} }

func unauthorized() *HTTPFail { return &HTTPFail{Status: http.StatusUnauthorized} }
func badRequest() *HTTPFail   { return &HTTPFail{Status: http.StatusBadRequest} }
func notFound() *HTTPFail     { return bootError(http.StatusNotFound) }
func forbidden() *HTTPFail    { return bootError(http.StatusForbidden) }

var bootReason = map[int]string{400: "Bad Request", 403: "Forbidden", 404: "Not Found", 500: "Internal Server Error"}

// writeJSON writes `application/json` without a charset, as Spring's Jackson converter does.
func writeJSON(w http.ResponseWriter, status int, body any) {
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(body); err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		return
	}
	out := bytes.TrimSuffix(buf.Bytes(), []byte("\n"))
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Content-Length", strconv.Itoa(len(out)))
	w.WriteHeader(status)
	_, _ = w.Write(out)
}

type bootErrorBody struct {
	Timestamp string `json:"timestamp"`
	Status    int    `json:"status"`
	Error     string `json:"error"`
	Path      string `json:"path"`
}

// sendFail renders a stop. Spring Boot's error page has no `message` (server.error.include-message=never) and its
// timestamp is an offset date-time (`+00:00`, not `Z`).
func sendFail(w http.ResponseWriter, r *http.Request, e *HTTPFail) {
	for k, v := range e.Headers {
		w.Header().Set(k, v)
	}
	if e.bootError {
		reason, ok := bootReason[e.Status]
		if !ok {
			reason = "Error"
		}
		path, _, _ := strings.Cut(r.RequestURI, "?")
		writeJSON(w, e.Status, bootErrorBody{
			Timestamp: time.Now().UTC().Format("2006-01-02T15:04:05.000") + "+00:00",
			Status:    e.Status,
			Error:     reason,
			Path:      path,
		})
		return
	}
	if e.Body == nil {
		w.WriteHeader(e.Status)
		return
	}
	writeJSON(w, e.Status, e.Body)
}

// FieldErrors is `{"errors":{"field":["message", ...]}}` with status 422 (ErrorResourceSerializer), fields in the
// order they failed.
type FieldErrors struct {
	keys []string
	msgs map[string][]string
}

func (f *FieldErrors) Add(field, message string) {
	if f.msgs == nil {
		f.msgs = map[string][]string{}
	}
	if _, ok := f.msgs[field]; !ok {
		f.keys = append(f.keys, field)
	}
	f.msgs[field] = append(f.msgs[field], message)
}

func (f *FieldErrors) Empty() bool { return len(f.keys) == 0 }

func (f *FieldErrors) MarshalJSON() ([]byte, error) {
	var b bytes.Buffer
	b.WriteByte('{')
	for i, k := range f.keys {
		if i > 0 {
			b.WriteByte(',')
		}
		kb, _ := json.Marshal(k)
		vb, _ := json.Marshal(f.msgs[k])
		b.Write(kb)
		b.WriteByte(':')
		b.Write(vb)
	}
	b.WriteByte('}')
	return b.Bytes(), nil
}

func (f *FieldErrors) Fail() *HTTPFail {
	return &HTTPFail{Status: http.StatusUnprocessableEntity, Body: map[string]any{"errors": f}}
}

// Bean is the bound request body: a key is present only when the client sent it. A value is a *string (nil for JSON
// null) or, for a list field, a []*string (nil slice for JSON null).
type Bean map[string]any

type fieldType int

const (
	stringField fieldType = iota
	stringListField
)

var mediaTypeRe = regexp.MustCompile(`^\s*([^/\s;,]+)/([^/\s;,]+)\s*(;.*)?$`)

var acceptJSON = map[string]string{"Accept": "application/json, application/*+json"}

func unsupportedMediaType() *HTTPFail {
	return &HTTPFail{Status: http.StatusUnsupportedMediaType, Headers: acceptJSON}
}

func isJSONType(typ, sub string) bool {
	return typ == "application" && (sub == "json" || (len(sub) > 5 && strings.HasSuffix(sub, "+json")))
}

// unassignedOrControl is the StrictHttpFirewall test: control characters and code points with no Unicode category.
func unassignedOrControl(s string) bool {
	for _, r := range s {
		if unicode.Is(unicode.Cc, r) {
			return true
		}
		if !unicode.In(r, unicode.L, unicode.M, unicode.N, unicode.P, unicode.S, unicode.Z, unicode.Cf, unicode.Co, unicode.Cs) {
			return true
		}
	}
	return false
}

// formUnescape decodes like the WHATWG URL parser: `+` is a space, a bad `%` escape stays as written.
func formUnescape(s string) string {
	s = strings.ReplaceAll(s, "+", " ")
	var out []byte
	for i := 0; i < len(s); i++ {
		if s[i] == '%' && i+2 < len(s) && isHex(s[i+1]) && isHex(s[i+2]) {
			v, _ := strconv.ParseUint(s[i+1:i+3], 16, 8)
			out = append(out, byte(v))
			i += 2
			continue
		}
		out = append(out, s[i])
	}
	return strings.ToValidUTF8(string(out), "�")
}

func isHex(c byte) bool {
	return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F')
}

// rejectUnprintableFormFields: for a form POST, Spring's ServletServerHttpRequest rebuilds the body from the request
// parameters and Spring Security's StrictHttpFirewall refuses names and values with control or unassigned characters.
// JSON sent as a form has a newline in its first "name", so the original answers 500 (RequestRejectedException).
func rejectUnprintableFormFields(raw []byte) *HTTPFail {
	text := strings.ToValidUTF8(string(raw), "�")
	for _, pair := range strings.Split(text, "&") {
		if pair == "" {
			continue
		}
		k, v, _ := strings.Cut(pair, "=")
		if unassignedOrControl(formUnescape(k)) || unassignedOrControl(formUnescape(v)) {
			return bootError(http.StatusInternalServerError)
		}
	}
	return nil
}

// coerceString is Jackson's scalar coercion to String: numbers keep their text, booleans become "true"/"false",
// objects and arrays are a 400.
func coerceString(v any) (*string, *HTTPFail) {
	switch t := v.(type) {
	case nil:
		return nil, nil
	case string:
		return &t, nil
	case json.Number:
		s := t.String()
		return &s, nil
	case bool:
		s := strconv.FormatBool(t)
		return &s, nil
	default:
		return nil, badRequest()
	}
}

// readBean is `@RequestBody` with UNWRAP_ROOT_VALUE: media type check (415), one root object named root (else 400),
// string fields coerced from scalars, unknown fields ignored.
func readBean(r *http.Request, root string, fields map[string]fieldType) (Bean, *HTTPFail) {
	raw, err := io.ReadAll(io.LimitReader(r.Body, 100<<20))
	if err != nil {
		return nil, badRequest()
	}
	ct, hasCT := r.Header["Content-Type"]
	if !hasCT {
		if len(raw) == 0 {
			return nil, badRequest()
		}
		return nil, unsupportedMediaType()
	}
	m := mediaTypeRe.FindStringSubmatch(ct[0])
	if m != nil && strings.EqualFold(m[1], "application") && strings.EqualFold(m[2], "x-www-form-urlencoded") && r.Method == http.MethodPost {
		if f := rejectUnprintableFormFields(raw); f != nil {
			return nil, f
		}
	}
	if m == nil || !isJSONType(strings.ToLower(m[1]), strings.ToLower(m[2])) {
		return nil, unsupportedMediaType()
	}
	if len(raw) == 0 {
		return nil, badRequest()
	}
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.UseNumber()
	var doc any
	if err := dec.Decode(&doc); err != nil {
		return nil, badRequest()
	}
	// Jackson reads one value and ignores what follows it (FAIL_ON_TRAILING_TOKENS is off).
	obj, ok := doc.(map[string]any)
	if !ok || len(obj) != 1 {
		return nil, badRequest()
	}
	inner, ok := obj[root].(map[string]any)
	if !ok {
		return nil, badRequest()
	}
	out := Bean{}
	for name, typ := range fields {
		v, present := inner[name]
		if !present {
			continue
		}
		if typ == stringField {
			s, f := coerceString(v)
			if f != nil {
				return nil, f
			}
			out[name] = s
			continue
		}
		switch list := v.(type) {
		case nil:
			out[name] = []*string(nil)
		case []any:
			items := make([]*string, 0, len(list))
			for _, x := range list {
				s, f := coerceString(x)
				if f != nil {
					return nil, f
				}
				items = append(items, s)
			}
			out[name] = items
		default:
			return nil, badRequest()
		}
	}
	return out, nil
}

// str is the string value of a bean field, nil when it is absent or null.
func (b Bean) str(name string) *string {
	s, _ := b[name].(*string)
	return s
}

// has reports whether the client sent the field at all.
func (b Bean) has(name string) bool {
	_, ok := b[name]
	return ok
}

// blank is Hibernate Validator's @NotBlank: null, or empty after Java's String.trim (which drops every code point up
// to U+0020, control characters included, and no other space).
func blank(v *string) bool {
	return v == nil || strings.TrimFunc(*v, func(r rune) bool { return r <= ' ' }) == ""
}

// queryValue is `@RequestParam String` text: absent is nil, a repeated parameter is joined with commas.
func queryValue(r *http.Request, name string) *string {
	vs, ok := r.URL.Query()[name]
	if !ok {
		return nil
	}
	s := strings.Join(vs, ",")
	return &s
}

// firstQueryValue is the text an `@RequestParam int` converts: Spring takes the first of repeated values.
func firstQueryValue(r *http.Request, name string) *string {
	vs, ok := r.URL.Query()[name]
	if !ok {
		return nil
	}
	return &vs[0]
}
