package main

// PHP arrays keep insertion order, Go maps do not. Input from the request and every answer use the same small value
// model: nil, bool, json.Number (the number's text as sent), string, []any (a PHP list) and *Obj (an associative
// array in insertion order). Decoding is `json_decode($s, true)`; encoding is `json_encode` with the flags Laravel
// uses (rules php.03 and php.04 of packs/laravel-to-go).

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"strconv"
	"strings"
	"unicode/utf16"
	"unicode/utf8"
)

// Obj is a PHP associative array: keys in insertion order.
type Obj struct {
	keys []string
	m    map[string]any
}

func newObj() *Obj { return &Obj{m: map[string]any{}} }

// obj builds an Obj from key, value pairs.
func obj(kv ...any) *Obj {
	o := newObj()
	for i := 0; i+1 < len(kv); i += 2 {
		o.Set(kv[i].(string), kv[i+1])
	}
	return o
}

// Set assigns like PHP: an existing key keeps its position.
func (o *Obj) Set(k string, v any) {
	if _, ok := o.m[k]; !ok {
		o.keys = append(o.keys, k)
	}
	o.m[k] = v
}

func (o *Obj) Get(k string) (any, bool) {
	v, ok := o.m[k]
	return v, ok
}

func (o *Obj) Delete(k string) {
	if _, ok := o.m[k]; !ok {
		return
	}
	delete(o.m, k)
	for i, x := range o.keys {
		if x == k {
			o.keys = append(o.keys[:i], o.keys[i+1:]...)
			break
		}
	}
}

func (o *Obj) Keys() []string { return o.keys }
func (o *Obj) Len() int       { return len(o.keys) }

func (o *Obj) Clone() *Obj {
	c := newObj()
	for _, k := range o.keys {
		c.Set(k, o.m[k])
	}
	return c
}

// decodeJSON is `json_decode($s, true)`: (value, true), or (nil, false) for text that is not JSON.
func decodeJSON(b []byte) (any, bool) {
	dec := json.NewDecoder(bytes.NewReader(b))
	dec.UseNumber()
	v, err := decodeValue(dec)
	if err != nil {
		return nil, false
	}
	if _, err := dec.Token(); err != io.EOF {
		return nil, false
	}
	return v, true
}

func decodeValue(dec *json.Decoder) (any, error) {
	t, err := dec.Token()
	if err != nil {
		return nil, err
	}
	switch x := t.(type) {
	case json.Delim:
		switch x {
		case '{':
			o := newObj()
			for dec.More() {
				kt, err := dec.Token()
				if err != nil {
					return nil, err
				}
				k, ok := kt.(string)
				if !ok {
					return nil, fmt.Errorf("key")
				}
				v, err := decodeValue(dec)
				if err != nil {
					return nil, err
				}
				o.Set(k, v)
			}
			if _, err := dec.Token(); err != nil {
				return nil, err
			}
			return o, nil
		case '[':
			a := []any{}
			for dec.More() {
				v, err := decodeValue(dec)
				if err != nil {
					return nil, err
				}
				a = append(a, v)
			}
			if _, err := dec.Token(); err != nil {
				return nil, err
			}
			return a, nil
		}
		return nil, fmt.Errorf("delimiter")
	default:
		return x, nil // nil, bool, json.Number, string
	}
}

// phpEncode is `json_encode($v)` as `response()->json()` sends it: `\/` for a slash, `\uXXXX` for non-ASCII.
func phpEncode(v any) []byte {
	var b strings.Builder
	encode(&b, v, true, -1)
	return []byte(b.String())
}

// phpEncodePretty is `JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES`, the exception handler's own JSON.
func phpEncodePretty(v any) []byte {
	var b strings.Builder
	encode(&b, v, false, 0)
	return []byte(b.String())
}

func encode(b *strings.Builder, v any, slashes bool, indent int) {
	nl := func(level int) {
		if indent >= 0 {
			b.WriteByte('\n')
			b.WriteString(strings.Repeat("    ", level))
		}
	}
	sep := ":"
	if indent >= 0 {
		sep = ": "
	}
	switch x := v.(type) {
	case nil:
		b.WriteString("null")
	case bool:
		b.WriteString(strconv.FormatBool(x))
	case json.Number:
		b.WriteString(x.String())
	case int:
		b.WriteString(strconv.Itoa(x))
	case int64:
		b.WriteString(strconv.FormatInt(x, 10))
	case string:
		encodeString(b, x, slashes)
	case *string:
		if x == nil {
			b.WriteString("null")
		} else {
			encodeString(b, *x, slashes)
		}
	case []any:
		if x == nil {
			b.WriteString("null") // like encoding/json: a list the original answers as [] starts as []any{}
			return
		}
		if len(x) == 0 {
			b.WriteString("[]")
			return
		}
		b.WriteByte('[')
		for i, e := range x {
			if i > 0 {
				b.WriteByte(',')
			}
			nl(indent + 1)
			encode(b, e, slashes, next(indent))
		}
		nl(indent)
		b.WriteByte(']')
	case []string:
		a := make([]any, len(x))
		for i, s := range x {
			a[i] = s
		}
		encode(b, a, slashes, indent)
	case *Obj:
		if x.Len() == 0 {
			b.WriteString("[]") // an empty PHP array is a list
			return
		}
		b.WriteByte('{')
		for i, k := range x.keys {
			if i > 0 {
				b.WriteByte(',')
			}
			nl(indent + 1)
			encodeString(b, k, slashes)
			b.WriteString(sep)
			encode(b, x.m[k], slashes, next(indent))
		}
		nl(indent)
		b.WriteByte('}')
	default:
		panic(fmt.Sprintf("phpEncode: unsupported %T", v))
	}
}

func next(indent int) int {
	if indent < 0 {
		return -1
	}
	return indent + 1
}

func encodeString(b *strings.Builder, s string, slashes bool) {
	b.WriteByte('"')
	for _, r := range s {
		switch {
		case r == '"':
			b.WriteString(`\"`)
		case r == '\\':
			b.WriteString(`\\`)
		case r == '/' && slashes:
			b.WriteString(`\/`)
		case r == '\b':
			b.WriteString(`\b`)
		case r == '\f':
			b.WriteString(`\f`)
		case r == '\n':
			b.WriteString(`\n`)
		case r == '\r':
			b.WriteString(`\r`)
		case r == '\t':
			b.WriteString(`\t`)
		case r < 0x20:
			fmt.Fprintf(b, `\u%04x`, r)
		case r < utf8.RuneSelf:
			b.WriteRune(r)
		default:
			for _, u := range utf16.Encode([]rune{r}) {
				fmt.Fprintf(b, `\u%04x`, u)
			}
		}
	}
	b.WriteByte('"')
}
