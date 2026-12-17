package main

import (
	"fmt"
	"math"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"
	"unicode/utf16"
)

// J is an ordered JSON object, written with JSON.stringify's rules (Sequelize's toJSON order, Express's res.json).
type J []kv

type kv struct {
	k string
	v any
}

// jsQuote is JSON.stringify for a string: only `"`, `\`, control characters and lone surrogates are escaped.
func jsQuote(s string) string {
	var b strings.Builder
	b.WriteByte('"')
	for _, r := range s {
		switch r {
		case '"':
			b.WriteString(`\"`)
		case '\\':
			b.WriteString(`\\`)
		case '\b':
			b.WriteString(`\b`)
		case '\f':
			b.WriteString(`\f`)
		case '\n':
			b.WriteString(`\n`)
		case '\r':
			b.WriteString(`\r`)
		case '\t':
			b.WriteString(`\t`)
		default:
			if r < 0x20 {
				fmt.Fprintf(&b, `\u%04x`, r)
			} else {
				b.WriteRune(r)
			}
		}
	}
	b.WriteByte('"')
	return b.String()
}

// jsonText is JSON.stringify(v). undefined members of objects are left out by the callers.
func jsonText(v any) string {
	switch x := v.(type) {
	case nil, undefinedT:
		return "null"
	case bool:
		return strconv.FormatBool(x)
	case float64:
		if math.IsNaN(x) || math.IsInf(x, 0) {
			return "null"
		}
		return numberString(x)
	case int:
		return strconv.Itoa(x)
	case string:
		return jsQuote(x)
	case time.Time:
		return `"` + x.UTC().Format("2006-01-02T15:04:05.000Z") + `"`
	case []any:
		parts := make([]string, len(x))
		for i, e := range x {
			parts[i] = jsonText(e)
		}
		return "[" + strings.Join(parts, ",") + "]"
	case []string:
		parts := make([]string, len(x))
		for i, e := range x {
			parts[i] = jsQuote(e)
		}
		return "[" + strings.Join(parts, ",") + "]"
	case *Object:
		parts := []string{}
		for _, k := range orderedKeys(x) {
			if x.vals[k] == undefined {
				continue
			}
			parts = append(parts, jsQuote(k)+":"+jsonText(x.vals[k]))
		}
		return "{" + strings.Join(parts, ",") + "}"
	case J:
		parts := []string{}
		for _, p := range x {
			if p.v == undefined {
				continue
			}
			parts = append(parts, jsQuote(p.k)+":"+jsonText(p.v))
		}
		return "{" + strings.Join(parts, ",") + "}"
	}
	return "null"
}

// orderedKeys is JS property order: integer-like keys ascending first, then the others in insertion order.
func orderedKeys(o *Object) []string {
	var ints, rest []string
	for _, k := range o.keys {
		if n, err := strconv.ParseUint(k, 10, 32); err == nil && strconv.FormatUint(n, 10) == k {
			ints = append(ints, k)
		} else {
			rest = append(rest, k)
		}
	}
	sort.Slice(ints, func(i, j int) bool { a, _ := strconv.Atoi(ints[i]); b, _ := strconv.Atoi(ints[j]); return a < b })
	return append(ints, rest...)
}

// inspect is a short util.inspect, for Sequelize's "Invalid value" message.
func inspect(v any) string {
	switch x := v.(type) {
	case *Object:
		if len(x.keys) == 0 {
			return "{}"
		}
		parts := []string{}
		for _, k := range orderedKeys(x) {
			parts = append(parts, k+": "+inspect(x.vals[k]))
		}
		return "{ " + strings.Join(parts, ", ") + " }"
	case string:
		return "'" + x + "'"
	case []any:
		parts := []string{}
		for _, e := range x {
			parts = append(parts, inspect(e))
		}
		if len(parts) == 0 {
			return "[]"
		}
		return "[ " + strings.Join(parts, ", ") + " ]"
	}
	return jsString(v)
}

// sendJSON is Express's res.json.
func sendJSON(w http.ResponseWriter, status int, body any) {
	text := jsonText(body)
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Content-Length", strconv.Itoa(len(text)))
	w.WriteHeader(status)
	_, _ = w.Write([]byte(text))
}

// errorBody is the original's errorHandler body.
func errorBody(msg string) J { return J{{"errors", J{{"body", []string{msg}}}}} }

// The original's own error classes (helper/customErrors.js) and their statuses.
type appError struct {
	status int
	msg    string
}

func (e *appError) Error() string { return e.msg }

func notFound(property string, message ...string) error {
	m := ""
	if len(message) > 0 {
		m = message[0]
	}
	return &appError{404, property + " not found " + m}
}
func unauthorized() error              { return &appError{401, "You need to login first!"} }
func forbidden(what string) error      { return &appError{403, "You are not the author of this " + what} }
func fieldRequired(field string) error { return &appError{422, field + " is required"} }
func alreadyTaken(property, message string) error {
	return &appError{422, property + " already exists.. " + message}
}
func validationError(msg string) error { return &appError{422, msg} }

// utf16Index is String.prototype.indexOf on UTF-16 units (for messages that quote positions).
func utf16Index(s, sub string) int {
	i := strings.Index(s, sub)
	if i < 0 {
		return -1
	}
	return len(utf16.Encode([]rune(s[:i])))
}
