// django-ninja's request body and the pydantic v2 rules of the original's input schemas, with pydantic's messages.
// pydantic does not run in Go, so each decision is written out in the order the schemas make it (rules ninja.*).
//
//  1. `request.body` is parsed as JSON whatever the content type: no body is a 422 on `data`, a body that is not JSON
//     a 400 `{"detail": "Cannot parse request body"}`.
//  2. Schemas read their input through ninja's DjangoGetter: a value that is not an object is read by attribute and
//     a callable attribute is called, so `{"article": "x"}` reads `"x".title()` as the title. Anything else is missing.
//  3. Validation errors are grouped as `{<last element of loc>: [messages]}` in field order.
package main

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"strconv"
	"strings"
	"unicode"
	"unicode/utf8"
)

// pydantic's and the schemas' messages (pydantic_core error types `missing`, `string_type`, `list_type`,
// `string_too_long`, `int_parsing`; the `can't be blank` and `is invalid` validators of the original's schemas).
const (
	msgRequired = "Field required"
	msgNotStr   = "Input should be a valid string"
	msgNotList  = "Input should be a valid list"
	msgNotInt   = "Input should be a valid integer, unable to parse string as an integer"
	msgBlank    = "can't be blank"
	msgInvalid  = "is invalid"
)

// Errors is the `errors` object of the validation handler in config/urls.py: field names in the order pydantic
// reported them, each with its messages.
type Errors struct {
	keys []string
	msgs map[string][]string
}

func (e *Errors) Add(field, msg string) {
	if e.msgs == nil {
		e.msgs = map[string][]string{}
	}
	if _, ok := e.msgs[field]; !ok {
		e.keys = append(e.keys, field)
	}
	e.msgs[field] = append(e.msgs[field], msg)
}

func (e *Errors) Empty() bool { return len(e.keys) == 0 }

// Check is the 422 when anything was added.
func (e *Errors) Check() error {
	if e.Empty() {
		return nil
	}
	return jsonReply(422, map[string]any{"errors": *e})
}

func (e Errors) MarshalJSON() ([]byte, error) {
	var b bytes.Buffer
	b.WriteByte('{')
	for i, k := range e.keys {
		if i > 0 {
			b.WriteByte(',')
		}
		kb, _ := json.Marshal(k)
		vb, _ := json.Marshal(e.msgs[k])
		b.Write(kb)
		b.WriteByte(':')
		b.Write(vb)
	}
	b.WriteByte('}')
	return b.Bytes(), nil
}

// pyTitle is Python's `str.title()`: the first cased character of each run upper case, the rest lower case.
func pyTitle(s string) string {
	var b strings.Builder
	prevCased := false
	for _, c := range s {
		cased := unicode.IsLower(c) || unicode.IsUpper(c) || unicode.IsTitle(c)
		switch {
		case cased && prevCased:
			b.WriteRune(unicode.ToLower(c))
		case cased:
			b.WriteRune(unicode.ToTitle(c))
		default:
			b.WriteRune(c)
		}
		prevCased = cased
	}
	return b.String()
}

// get is `DjangoGetter(obj).<key>`: a key of an object, or the one attribute of a string the schemas ask for (`title`).
func get(obj any, key string) (any, bool) {
	switch o := obj.(type) {
	case map[string]any:
		v, ok := o[key]
		return v, ok
	case string:
		if key == "title" {
			return pyTitle(o), true
		}
	}
	return nil, false
}

// parseJSON is Python's `json.loads` of the body bytes: UTF-8 only, one value, nothing but whitespace after it.
// Number values are never read (only their type), so float64 is enough.
func parseJSON(raw []byte) (any, bool) {
	if !utf8.Valid(raw) {
		return nil, false
	}
	var v any
	if err := json.Unmarshal(raw, &v); err != nil {
		return nil, false
	}
	return v, true
}

// bodyRoot is `Body.model_validate({"data": json.loads(request.body)})`: the value of the schema's single root field
// (`user`, `article`, `comment`), or the 400 or 422 the original answers. Ninja reads the body whatever the
// Content-Type says, so the port never looks at it (ninja.01).
func bodyRoot(r *http.Request, name string) (any, error) {
	raw, err := io.ReadAll(r.Body)
	if err != nil {
		return nil, err
	}
	if len(raw) == 0 {
		return nil, fieldErrors(422, "data", msgRequired)
	}
	data, ok := parseJSON(raw)
	if !ok {
		return nil, jsonReply(400, map[string]any{"detail": "Cannot parse request body"})
	}
	v, ok := get(data, name)
	if !ok {
		return nil, fieldErrors(422, name, msgRequired)
	}
	return v, nil
}

// pyLen is `len(str)` in Python: code points, not bytes (ninja.06).
func pyLen(s string) int { return utf8.RuneCountInString(s) }

// reqStr is a required `str` field: missing, `can't be blank` first when the schema's validator runs before the type
// check, not a string, or longer than max (0: no limit). ok is false when an error was added.
func reqStr(e *Errors, obj any, field string, blankBefore bool, max int) (string, bool) {
	v, ok := get(obj, field)
	if !ok {
		e.Add(field, msgRequired)
		return "", false
	}
	if s, isStr := v.(string); blankBefore && isStr && s == "" {
		e.Add(field, msgBlank)
		return "", false
	}
	s, isStr := v.(string)
	if !isStr {
		e.Add(field, msgNotStr)
		return "", false
	}
	if max > 0 && pyLen(s) > max {
		e.Add(field, "String should have at most "+strconv.Itoa(max)+" characters")
		return "", false
	}
	return s, true
}

// optStrList is a `list[str]` field that may be absent (`EMPTY`): given is false when absent. An item that is not a
// string is reported under its index.
func optStrList(e *Errors, obj any, field string) (list []string, given bool) {
	v, ok := get(obj, field)
	if !ok {
		return nil, false
	}
	items, isList := v.([]any)
	if !isList {
		e.Add(field, msgNotList)
		return nil, true
	}
	list = []string{}
	for i, it := range items {
		s, isStr := it.(string)
		if !isStr {
			e.Add(strconv.Itoa(i), msgNotStr)
			continue
		}
		list = append(list, s)
	}
	return list, true
}

// optNullableStr is a `str | None = None` field (the article update): given is false when absent, null is nil.
func optNullableStr(e *Errors, obj any, field string) (val *string, given bool) {
	v, ok := get(obj, field)
	if !ok {
		return nil, false
	}
	switch s := v.(type) {
	case nil:
		return nil, true
	case string:
		if s == "" {
			e.Add(field, msgBlank)
		}
		return &s, true
	}
	e.Add(field, msgNotStr)
	return nil, true
}

// pyInt is pydantic's lax `int` from a string: surrounding whitespace, an optional sign and digits.
func pyInt(s string) (int64, bool) {
	t := strings.TrimSpace(s)
	d := strings.TrimLeft(t, "+-")
	if d == "" || len(t)-len(d) > 1 || strings.Trim(d, "0123456789") != "" {
		return 0, false
	}
	n, err := strconv.ParseInt(strings.TrimPrefix(t, "+"), 10, 64)
	return n, err == nil
}
