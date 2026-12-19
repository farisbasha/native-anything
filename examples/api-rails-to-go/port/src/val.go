package main

// JSON values as Rails and the views see them. A request body keeps its key order and its number literals (Ruby's
// `inspect` of a Hash prints both), a database row keeps its column order, and a view keeps jbuilder's key order. Go's
// map has no order and encoding/json turns every number into float64, so values are plain Go types:
// nil, bool, string, int64, json.Number (a number literal from a request), []any and *Obj (rule json.01).

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"math"
	"strconv"
	"strings"
)

// Obj is an object with its keys in insertion order. Setting an existing key keeps its place.
type Obj struct {
	keys []string
	m    map[string]any
}

func NewObj() *Obj { return &Obj{m: map[string]any{}} }

// O builds an object from key, value pairs.
func O(kv ...any) *Obj {
	o := NewObj()
	for i := 0; i+1 < len(kv); i += 2 {
		o.Set(kv[i].(string), kv[i+1])
	}
	return o
}

func (o *Obj) Set(k string, v any) {
	if _, ok := o.m[k]; !ok {
		o.keys = append(o.keys, k)
	}
	o.m[k] = v
}

func (o *Obj) Get(k string) (any, bool) {
	if o == nil {
		return nil, false
	}
	v, ok := o.m[k]
	return v, ok
}

// V is the value of k, nil when absent.
func (o *Obj) V(k string) any {
	v, _ := o.Get(k)
	return v
}

func (o *Obj) Has(k string) bool {
	_, ok := o.Get(k)
	return ok
}

func (o *Obj) Del(k string) {
	if _, ok := o.m[k]; !ok {
		return
	}
	delete(o.m, k)
	for i, x := range o.keys {
		if x == k {
			o.keys = append(o.keys[:i:i], o.keys[i+1:]...)
			break
		}
	}
}

func (o *Obj) Keys() []string { return o.keys }

func (o *Obj) Clone() *Obj {
	c := &Obj{keys: append([]string(nil), o.keys...), m: make(map[string]any, len(o.m))}
	for k, v := range o.m {
		c.m[k] = v
	}
	return c
}

// I is an integer column or value, false when it is not an integer.
func (o *Obj) I(k string) (int64, bool) {
	switch v := o.V(k).(type) {
	case int64:
		return v, true
	case json.Number:
		if n, err := v.Int64(); err == nil {
			return n, true
		}
	}
	return 0, false
}

// IP is I as a pointer: nil for NULL, the bind value of a nullable integer.
func (o *Obj) IP(k string) any {
	if n, ok := o.I(k); ok {
		return n
	}
	return nil
}

func (o *Obj) S(k string) (string, bool) {
	s, ok := o.V(k).(string)
	return s, ok
}

func (o *Obj) Null(k string) bool { return o.V(k) == nil }

// ---------- encoding ----------

// railsJSON is ActiveSupport's JSON: `&`, `<`, `>`, U+2028 and U+2029 as \u escapes, as encoding/json escapes strings.
func railsJSON(v any) []byte {
	var b bytes.Buffer
	encode(&b, v)
	return b.Bytes()
}

func encodeString(b *bytes.Buffer, s string) {
	j, _ := json.Marshal(s)
	b.Write(j)
}

func encode(b *bytes.Buffer, v any) {
	switch x := v.(type) {
	case nil:
		b.WriteString("null")
	case bool:
		if x {
			b.WriteString("true")
		} else {
			b.WriteString("false")
		}
	case string:
		encodeString(b, x)
	case int64:
		b.WriteString(strconv.FormatInt(x, 10))
	case int:
		b.WriteString(strconv.Itoa(x))
	case json.Number:
		b.WriteString(x.String())
	case float64:
		b.WriteString(strconv.FormatFloat(x, 'g', -1, 64))
	case []any:
		// like encoding/json: a nil slice is null, so every list a view writes is made with make (rule json.02)
		if x == nil {
			b.WriteString("null")
			return
		}
		b.WriteByte('[')
		for i, e := range x {
			if i > 0 {
				b.WriteByte(',')
			}
			encode(b, e)
		}
		b.WriteByte(']')
	case *Obj:
		if x == nil {
			b.WriteString("null")
			return
		}
		b.WriteByte('{')
		for i, k := range x.keys {
			if i > 0 {
				b.WriteByte(',')
			}
			encodeString(b, k)
			b.WriteByte(':')
			encode(b, x.m[k])
		}
		b.WriteByte('}')
	default:
		j, _ := json.Marshal(x)
		b.Write(j)
	}
}

// ---------- decoding ----------

var errJSON = errors.New("invalid JSON")

// parseJSON reads one JSON value with ordered objects and number literals; trailing text is an error.
func parseJSON(text string) (any, error) {
	d := json.NewDecoder(strings.NewReader(text))
	d.UseNumber()
	v, err := decodeValue(d)
	if err != nil {
		return nil, err
	}
	if _, err := d.Token(); err != io.EOF {
		return nil, errJSON
	}
	return v, nil
}

func decodeValue(d *json.Decoder) (any, error) {
	t, err := d.Token()
	if err != nil {
		return nil, errJSON
	}
	switch x := t.(type) {
	case json.Delim:
		switch x {
		case '{':
			o := NewObj()
			for d.More() {
				kt, err := d.Token()
				if err != nil {
					return nil, errJSON
				}
				k, ok := kt.(string)
				if !ok {
					return nil, errJSON
				}
				v, err := decodeValue(d)
				if err != nil {
					return nil, err
				}
				o.Set(k, v)
			}
			if _, err := d.Token(); err != nil {
				return nil, errJSON
			}
			return o, nil
		case '[':
			a := make([]any, 0)
			for d.More() {
				v, err := decodeValue(d)
				if err != nil {
					return nil, err
				}
				a = append(a, v)
			}
			if _, err := d.Token(); err != nil {
				return nil, errJSON
			}
			return a, nil
		}
		return nil, errJSON
	case json.Number, string, bool, nil:
		return x, nil
	}
	return nil, errJSON
}

// ---------- Ruby's view of the values ----------

func isIntLiteral(n json.Number) bool { return !strings.ContainsAny(string(n), ".eE") }

// floatS is Ruby's `Float#to_s` for the floats a JSON body carries.
func floatS(f float64) string {
	if f == math.Trunc(f) && math.Abs(f) < 1e16 {
		return strconv.FormatFloat(f, 'f', 1, 64)
	}
	return strconv.FormatFloat(f, 'f', -1, 64)
}

func numS(n json.Number) string {
	if isIntLiteral(n) {
		if i, err := n.Int64(); err == nil {
			return strconv.FormatInt(i, 10)
		}
	}
	f, _ := n.Float64()
	return floatS(f)
}

// jsonText is a JSON string without HTML escaping (Ruby's String#inspect for the strings a body carries).
func jsonText(s string) string {
	var b bytes.Buffer
	e := json.NewEncoder(&b)
	e.SetEscapeHTML(false)
	_ = e.Encode(s)
	return strings.TrimSuffix(b.String(), "\n")
}

// inspect is Ruby's `inspect` of a JSON value (a String column that receives an Array or a Hash).
func inspect(v any) string {
	switch x := v.(type) {
	case nil:
		return "nil"
	case string:
		return jsonText(x)
	case json.Number:
		return numS(x)
	case int64:
		return strconv.FormatInt(x, 10)
	case bool:
		return strconv.FormatBool(x)
	case []any:
		parts := make([]string, len(x))
		for i, e := range x {
			parts[i] = inspect(e)
		}
		return "[" + strings.Join(parts, ", ") + "]"
	case *Obj:
		parts := make([]string, 0, len(x.keys))
		for _, k := range x.keys {
			parts = append(parts, jsonText(k)+" => "+inspect(x.m[k]))
		}
		return "{" + strings.Join(parts, ", ") + "}"
	}
	return ""
}

// castString is `ActiveModel::Type::String#cast`; ok is false for nil.
func castString(v any) (string, bool) {
	switch x := v.(type) {
	case nil:
		return "", false
	case string:
		return x, true
	case bool:
		if x {
			return "t", true
		}
		return "f", true
	case json.Number:
		return numS(x), true
	case int64:
		return strconv.FormatInt(x, 10), true
	}
	return inspect(v), true
}

// strOrNil is castString as a value: the string, or nil.
func strOrNil(v any) any {
	if s, ok := castString(v); ok {
		return s
	}
	return nil
}

func saturate(f float64) int64 {
	switch {
	case math.IsNaN(f):
		return 0
	case f >= 9.223372036854775807e18:
		return math.MaxInt64
	case f <= -9.223372036854775808e18:
		return math.MinInt64
	}
	return int64(f)
}

// leadingInt is Ruby's leading integer of a string (`String#to_i` with underscores, ActiveModel's cast without).
func leadingInt(s string, underscores bool) (int64, bool) {
	t := strings.TrimLeft(s, " \t\n\v\f\r")
	i := 0
	if i < len(t) && (t[i] == '+' || t[i] == '-') {
		i++
	}
	start := i
	for i < len(t) && ((t[i] >= '0' && t[i] <= '9') || (underscores && t[i] == '_' && i > start)) {
		i++
	}
	if i == start {
		return 0, false
	}
	digits := strings.ReplaceAll(t[:i], "_", "")
	if n, err := strconv.ParseInt(digits, 10, 64); err == nil {
		return n, true
	}
	if f, err := strconv.ParseFloat(digits, 64); err == nil {
		return saturate(f), true
	}
	return 0, false
}

func numInt(n json.Number) int64 {
	if isIntLiteral(n) {
		if i, err := n.Int64(); err == nil {
			return i
		}
	}
	f, _ := n.Float64()
	return saturate(math.Trunc(f))
}

// castInt is `ActiveModel::Type::Integer#cast`: "abc" is 0, a blank string, an Array or a Hash is nil.
func castInt(v any) (int64, bool) {
	switch x := v.(type) {
	case bool:
		if x {
			return 1, true
		}
		return 0, true
	case json.Number:
		return numInt(x), true
	case int64:
		return x, true
	case string:
		if strings.TrimSpace(x) == "" {
			return 0, false
		}
		n, _ := leadingInt(x, false)
		return n, true
	}
	return 0, false
}

// toI is `params[name].to_i`: an Array or a Hash has no `to_i` (NoMethodError, a 500).
func toI(v any) (int64, error) {
	switch x := v.(type) {
	case json.Number:
		return numInt(x), nil
	case int64:
		return x, nil
	case string:
		n, _ := leadingInt(x, true)
		return n, nil
	case nil, bool:
		return 0, nil
	}
	return 0, serverError("undefined method to_i")
}

// findID is the id `find(id)` can match in an `integer` column.
func findID(v any) (int64, bool) {
	n, ok := castInt(v)
	if !ok || n > math.MaxInt32 || n < math.MinInt32 {
		return 0, false
	}
	return n, true
}

// blank is Rails' `blank?` for a parameter.
func blank(v any) bool {
	switch x := v.(type) {
	case nil:
		return true
	case bool:
		return !x
	case string:
		return strings.TrimSpace(x) == ""
	case []any:
		return len(x) == 0
	case *Obj:
		return len(x.keys) == 0
	}
	return false
}

// eq compares two values the way the Rust and Ruby sides compare them: same kind, same content.
func eq(a, b any) bool {
	switch x := a.(type) {
	case nil:
		return b == nil
	case bool:
		y, ok := b.(bool)
		return ok && x == y
	case string:
		y, ok := b.(string)
		return ok && x == y
	case int64:
		switch y := b.(type) {
		case int64:
			return x == y
		case json.Number:
			n, err := y.Int64()
			return isIntLiteral(y) && err == nil && n == x
		}
		return false
	case json.Number:
		switch y := b.(type) {
		case int64:
			return eq(y, x)
		case json.Number:
			return x == y
		}
		return false
	case []any:
		y, ok := b.([]any)
		if !ok || len(x) != len(y) {
			return false
		}
		for i := range x {
			if !eq(x[i], y[i]) {
				return false
			}
		}
		return true
	case *Obj:
		y, ok := b.(*Obj)
		if !ok || len(x.keys) != len(y.keys) {
			return false
		}
		for _, k := range x.keys {
			yv, has := y.Get(k)
			if !has || !eq(x.m[k], yv) {
				return false
			}
		}
		return true
	}
	return false
}

// ints turns ids into a JSON list (never nil).
func ints(v []int64) []any {
	out := make([]any, 0, len(v))
	for _, x := range v {
		out = append(out, x)
	}
	return out
}

// idsOf reads an integer array column.
func idsOf(v any) []int64 {
	out := []int64{}
	if a, ok := v.([]any); ok {
		for _, x := range a {
			if n, ok := x.(int64); ok {
				out = append(out, n)
			}
		}
	}
	return out
}

func i32s(v []int64) []int32 {
	out := make([]int32, len(v))
	for i, x := range v {
		out[i] = int32(x)
	}
	return out
}

func containsI(v []int64, x int64) bool {
	for _, y := range v {
		if y == x {
			return true
		}
	}
	return false
}
