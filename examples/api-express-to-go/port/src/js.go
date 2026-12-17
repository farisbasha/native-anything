package main

import (
	"fmt"
	"math"
	"strconv"
	"strings"
	"unicode"
	"unicode/utf16"
)

// The original is JavaScript: request bodies are JS values, and many answers are the text of a JS TypeError. This file
// models the values (JSON.parse output) and the few runtime rules the handlers depend on.

// undefinedT is JavaScript's `undefined`: a missing property. JSON null is Go nil.
type undefinedT struct{}

var undefined = undefinedT{}

// Object is a parsed JSON object: keys in insertion order (a repeated key keeps its first place, last value wins).
type Object struct {
	keys []string
	vals map[string]any
}

func newObject() *Object { return &Object{vals: map[string]any{}} }

func (o *Object) set(k string, v any) {
	if _, ok := o.vals[k]; !ok {
		o.keys = append(o.keys, k)
	}
	o.vals[k] = v
}

// get is property access on any JS value: missing properties are undefined; strings, numbers and booleans have none
// of the properties the handlers read.
func get(v any, key string) any {
	if o, ok := v.(*Object); ok {
		if x, ok := o.vals[key]; ok {
			return x
		}
	}
	return undefined
}

// TypeError is a JavaScript runtime error; the original's error handler answers it as a 500 with its message.
type TypeError struct{ msg string }

func (e *TypeError) Error() string { return e.msg }

func jsTypeError(format string, a ...any) error { return &TypeError{fmt.Sprintf(format, a...)} }

// read is `expr.key` on a value that may be undefined or null (V8's message).
func read(v any, key string) (any, error) {
	switch v.(type) {
	case undefinedT:
		return nil, jsTypeError("Cannot read properties of undefined (reading '%s')", key)
	case nil:
		return nil, jsTypeError("Cannot read properties of null (reading '%s')", key)
	}
	return get(v, key), nil
}

// destructure is `const { first, ... } = expr` (V8 names the first property and the source expression).
func destructure(v any, first, expr string) error {
	switch v.(type) {
	case undefinedT:
		return jsTypeError("Cannot destructure property '%s' of '%s' as it is undefined.", first, expr)
	case nil:
		return jsTypeError("Cannot destructure property '%s' of '%s' as it is null.", first, expr)
	}
	return nil
}

// truthy is JavaScript's ToBoolean.
func truthy(v any) bool {
	switch x := v.(type) {
	case undefinedT, nil:
		return false
	case bool:
		return x
	case float64:
		return x != 0 && !math.IsNaN(x)
	case string:
		return x != ""
	}
	return true
}

// numberString is Number.prototype.toString() for the values JSON can carry.
func numberString(f float64) string {
	switch {
	case math.IsNaN(f):
		return "NaN"
	case math.IsInf(f, 1):
		return "Infinity"
	case math.IsInf(f, -1):
		return "-Infinity"
	case f == 0:
		return "0"
	}
	abs := math.Abs(f)
	if abs >= 1e-6 && abs < 1e21 {
		return strconv.FormatFloat(f, 'f', -1, 64)
	}
	s := strconv.FormatFloat(f, 'e', -1, 64) // 1e+21, 1.5e-7
	mant, exp, _ := strings.Cut(s, "e")
	exp = strings.TrimLeft(exp, "+")
	sign := "+"
	if strings.HasPrefix(exp, "-") {
		sign, exp = "-", exp[1:]
	}
	return mant + "e" + sign + strings.TrimLeft(exp, "0")
}

// jsString is String(v).
func jsString(v any) string {
	switch x := v.(type) {
	case undefinedT:
		return "undefined"
	case nil:
		return "null"
	case bool:
		return strconv.FormatBool(x)
	case float64:
		return numberString(x)
	case string:
		return x
	case []any:
		parts := make([]string, len(x))
		for i, e := range x {
			if e == nil || e == undefined {
				continue
			}
			parts[i] = jsString(e)
		}
		return strings.Join(parts, ",")
	}
	return "[object Object]"
}

// toNumber is the `*` operator's ToNumber on a query value (a string, an array of strings, or a number).
func toNumber(v any) float64 {
	switch x := v.(type) {
	case float64:
		return x
	case []any:
		if len(x) == 0 {
			return 0
		}
		if len(x) == 1 {
			return toNumber(jsString(x[0]))
		}
		return math.NaN()
	case string:
		t := jsTrim(x)
		if t == "" {
			return 0
		}
		if len(t) > 2 && t[0] == '0' && (t[1] == 'x' || t[1] == 'X' || t[1] == 'o' || t[1] == 'O' || t[1] == 'b' || t[1] == 'B') {
			base := map[byte]int{'x': 16, 'X': 16, 'o': 8, 'O': 8, 'b': 2, 'B': 2}[t[1]]
			n, err := strconv.ParseUint(t[2:], base, 64)
			if err != nil {
				return math.NaN()
			}
			return float64(n)
		}
		switch t {
		case "Infinity", "+Infinity":
			return math.Inf(1)
		case "-Infinity":
			return math.Inf(-1)
		}
		if strings.ContainsAny(t, "xXnNiI_") { // not decimal literal text that ParseFloat would otherwise accept
			return math.NaN()
		}
		f, err := strconv.ParseFloat(t, 64)
		if err != nil {
			if ne, ok := err.(*strconv.NumError); ok && ne.Err == strconv.ErrRange {
				return f
			}
			return math.NaN()
		}
		return f
	}
	return math.NaN()
}

// parseInt is parseInt(String(v)) with no radix: leading whitespace, a sign, `0x` means hex, then digits.
func parseInt(v any) float64 {
	s := jsTrim(jsString(v))
	sign := 1.0
	if strings.HasPrefix(s, "-") {
		sign, s = -1, s[1:]
	} else if strings.HasPrefix(s, "+") {
		s = s[1:]
	}
	base := 10
	if len(s) >= 2 && s[0] == '0' && (s[1] == 'x' || s[1] == 'X') {
		base, s = 16, s[2:]
	}
	end := 0
	for end < len(s) && digitValue(s[end]) < base {
		end++
	}
	if end == 0 {
		return math.NaN()
	}
	f := 0.0
	for _, c := range []byte(s[:end]) {
		f = f*float64(base) + float64(digitValue(c))
	}
	return sign * f
}

func digitValue(c byte) int {
	switch {
	case c >= '0' && c <= '9':
		return int(c - '0')
	case c >= 'a' && c <= 'z':
		return int(c-'a') + 10
	case c >= 'A' && c <= 'Z':
		return int(c-'A') + 10
	}
	return 99
}

// isJSWhitespace is the set String.prototype.trim removes: WhiteSpace and LineTerminator.
func isJSWhitespace(r rune) bool {
	switch r {
	case '\t', '\n', '\v', '\f', '\r', ' ', ' ', ' ', ' ', ' ', ' ', ' ', '　', '\ufeff':
		return true
	}
	return r >= ' ' && r <= ' '
}

func jsTrim(s string) string { return strings.TrimFunc(s, isJSWhitespace) }

// utf16Len is a JS string's `length`.
func utf16Len(s string) int { return len(utf16.Encode([]rune(s))) }

// slugify is the original's helper: trim, toLowerCase, then every UTF-16 unit that is not [A-Za-z0-9] becomes "-".
func slugify(v any) (string, error) {
	s, ok := v.(string)
	if !ok {
		return "", jsTypeError("string.trim is not a function")
	}
	var b strings.Builder
	for _, u := range utf16.Encode([]rune(jsLower(jsTrim(s)))) {
		if (u >= 'a' && u <= 'z') || (u >= 'A' && u <= 'Z') || (u >= '0' && u <= '9') {
			b.WriteByte(byte(u))
		} else {
			b.WriteByte('-')
		}
	}
	return b.String(), nil
}

// jsLower is String.prototype.toLowerCase for the cases where Go's mapping differs.
func jsLower(s string) string {
	var b strings.Builder
	for _, r := range s {
		switch r {
		case 'İ': // İ: JS lower-cases to i + U+0307
			b.WriteString("i̇")
		default:
			b.WriteRune(unicode.ToLower(r))
		}
	}
	return b.String()
}

// iterate is `for (const x of v)`: arrays yield elements, strings yield code points.
func iterate(v any, name string) ([]any, error) {
	switch x := v.(type) {
	case []any:
		return x, nil
	case string:
		out := []any{}
		for _, r := range x {
			out = append(out, string(r))
		}
		return out, nil
	}
	return nil, jsTypeError("%s is not iterable", name)
}

// trimOf is `tag.trim()` on any element.
func trimOf(v any, name string) (string, error) {
	switch x := v.(type) {
	case string:
		return jsTrim(x), nil
	case undefinedT:
		return "", jsTypeError("Cannot read properties of undefined (reading 'trim')")
	case nil:
		return "", jsTypeError("Cannot read properties of null (reading 'trim')")
	}
	return "", jsTypeError("%s.trim is not a function", name)
}
