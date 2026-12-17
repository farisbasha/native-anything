package main

import (
	"fmt"
	"strconv"
	"strings"
	"unicode/utf16"
)

// parseJSON is V8's JSON.parse (Node 22) on the UTF-16 units of the text, with V8's SyntaxError messages: the original
// answers a bad body with that message as its 500 body.
func parseJSON(text string) (any, error) {
	p := &jsonParser{src: utf16.Encode([]rune(text))}
	p.skipWS()
	v, err := p.value()
	if err != nil {
		return nil, err
	}
	p.skipWS()
	if p.pos < len(p.src) {
		return nil, &SyntaxError{"Unexpected non-whitespace character after JSON" + strings.TrimPrefix(p.where(), " in JSON")}
	}
	return v, nil
}

type jsonParser struct {
	src []uint16
	pos int
}

// SyntaxError is a JSON.parse failure.
type SyntaxError struct{ msg string }

func (e *SyntaxError) Error() string { return e.msg }

func (p *jsonParser) where() string {
	line, col := 1, 1
	for _, u := range p.src[:p.pos] {
		if u == '\n' {
			line, col = line+1, 1
		} else {
			col++
		}
	}
	return fmt.Sprintf(" in JSON at position %d (line %d column %d)", p.pos, line, col)
}

func (p *jsonParser) fail(msg string) error { return &SyntaxError{msg + p.where()} }

// unexpected is V8's message for a character that cannot start or continue what it expects.
func (p *jsonParser) unexpected() error {
	if p.pos >= len(p.src) {
		return &SyntaxError{"Unexpected end of JSON input"}
	}
	c := p.src[p.pos]
	switch {
	case c == '"':
		return p.fail("Unexpected string")
	case c == '-' || (c >= '0' && c <= '9'):
		return p.fail("Unexpected number")
	}
	tok := string(utf16.Decode([]uint16{c}))
	if c >= 0xD800 && c <= 0xDFFF && p.pos+1 < len(p.src) {
		tok = string(utf16.Decode(p.src[p.pos : p.pos+2]))
	}
	const ctx = 10
	n := len(p.src)
	if n < 2*ctx+1 {
		return &SyntaxError{fmt.Sprintf("Unexpected token '%s', \"%s\" is not valid JSON", tok, string(utf16.Decode(p.src)))}
	}
	start, end := max(0, p.pos-ctx), min(n, p.pos+ctx)
	pre, post := "", ""
	if start > 0 {
		pre = "..."
	}
	if end < n {
		post = "..."
	}
	return &SyntaxError{fmt.Sprintf("Unexpected token '%s', %s\"%s\"%s is not valid JSON", tok, pre, string(utf16.Decode(p.src[start:end])), post)}
}

func (p *jsonParser) skipWS() {
	for p.pos < len(p.src) {
		switch p.src[p.pos] {
		case ' ', '\t', '\n', '\r':
			p.pos++
		default:
			return
		}
	}
}

func (p *jsonParser) peek() int {
	if p.pos < len(p.src) {
		return int(p.src[p.pos])
	}
	return -1
}

func (p *jsonParser) literal(word string, v any) (any, error) {
	for i := 0; i < len(word); i++ {
		if p.pos >= len(p.src) || p.src[p.pos] != uint16(word[i]) {
			return nil, p.unexpected()
		}
		p.pos++
	}
	return v, nil
}

func (p *jsonParser) value() (any, error) {
	switch c := p.peek(); {
	case c == '{':
		return p.object()
	case c == '[':
		return p.array()
	case c == '"':
		return p.str()
	case c == '-' || (c >= '0' && c <= '9'):
		return p.number()
	case c == 't':
		return p.literal("true", true)
	case c == 'f':
		return p.literal("false", false)
	case c == 'n':
		return p.literal("null", nil)
	}
	return nil, p.unexpected()
}

func (p *jsonParser) object() (any, error) {
	p.pos++ // {
	o := newObject()
	p.skipWS()
	if p.peek() == '}' {
		p.pos++
		return o, nil
	}
	for {
		if p.peek() != '"' {
			return nil, p.fail("Expected property name or '}'")
		}
		k, err := p.str()
		if err != nil {
			return nil, err
		}
		p.skipWS()
		if p.peek() != ':' {
			return nil, p.fail("Expected ':' after property name")
		}
		p.pos++
		p.skipWS()
		v, err := p.value()
		if err != nil {
			return nil, err
		}
		o.set(k.(string), v)
		p.skipWS()
		switch p.peek() {
		case ',':
			p.pos++
			p.skipWS()
			if p.peek() != '"' {
				return nil, p.fail("Expected double-quoted property name")
			}
		case '}':
			p.pos++
			return o, nil
		default:
			return nil, p.fail("Expected ',' or '}' after property value")
		}
	}
}

func (p *jsonParser) array() (any, error) {
	p.pos++ // [
	out := []any{}
	p.skipWS()
	if p.peek() == ']' {
		p.pos++
		return out, nil
	}
	for {
		v, err := p.value()
		if err != nil {
			return nil, err
		}
		out = append(out, v)
		p.skipWS()
		switch p.peek() {
		case ',':
			p.pos++
			p.skipWS()
			if p.peek() == ']' {
				return nil, p.unexpected()
			}
		case ']':
			p.pos++
			return out, nil
		case -1:
			return nil, p.unexpected()
		default:
			return nil, p.fail("Expected ',' or ']' after array element")
		}
	}
}

func (p *jsonParser) str() (any, error) {
	p.pos++ // opening quote
	var out []uint16
	for {
		if p.pos >= len(p.src) {
			return nil, p.fail("Unterminated string")
		}
		c := p.src[p.pos]
		switch {
		case c == '"':
			p.pos++
			return string(utf16.Decode(out)), nil
		case c < 0x20:
			return nil, p.fail("Bad control character in string literal")
		case c == '\\':
			p.pos++
			if p.pos >= len(p.src) {
				return nil, p.fail("Unterminated string")
			}
			e := p.src[p.pos]
			switch e {
			case '"', '\\', '/':
				out = append(out, e)
			case 'b':
				out = append(out, '\b')
			case 'f':
				out = append(out, '\f')
			case 'n':
				out = append(out, '\n')
			case 'r':
				out = append(out, '\r')
			case 't':
				out = append(out, '\t')
			case 'u':
				var v uint16
				for i := 1; i <= 4; i++ {
					if p.pos+i >= len(p.src) || digitValue(byte(min(p.src[p.pos+i], 0x7f))) >= 16 {
						p.pos += i
						return nil, p.fail("Bad Unicode escape")
					}
					v = v<<4 | uint16(digitValue(byte(p.src[p.pos+i])))
				}
				out = append(out, v)
				p.pos += 4
			default:
				return nil, p.fail("Bad escaped character")
			}
			p.pos++
		default:
			out = append(out, c)
			p.pos++
		}
	}
}

func (p *jsonParser) number() (any, error) {
	start := p.pos
	if p.peek() == '-' {
		p.pos++
		if c := p.peek(); c < '0' || c > '9' {
			return nil, p.fail("No number after minus sign")
		}
	}
	if p.peek() == '0' {
		p.pos++
	} else {
		for c := p.peek(); c >= '0' && c <= '9'; c = p.peek() {
			p.pos++
		}
	}
	if p.peek() == '.' {
		p.pos++
		if c := p.peek(); c < '0' || c > '9' {
			return nil, p.fail("Unterminated fractional number")
		}
		for c := p.peek(); c >= '0' && c <= '9'; c = p.peek() {
			p.pos++
		}
	}
	if c := p.peek(); c == 'e' || c == 'E' {
		p.pos++
		if c := p.peek(); c == '+' || c == '-' {
			p.pos++
		}
		if c := p.peek(); c < '0' || c > '9' {
			return nil, p.fail("Exponent part is missing a number")
		}
		for c := p.peek(); c >= '0' && c <= '9'; c = p.peek() {
			p.pos++
		}
	}
	f, _ := strconv.ParseFloat(string(utf16.Decode(p.src[start:p.pos])), 64)
	return f, nil
}

// strictBodyError is body-parser 2's strict mode for a body whose first character is not `{` or `[`: it parses the text
// with that character and everything after it replaced by `#`, then puts the original text back into V8's message.
func strictBodyError(text string) error {
	units := utf16.Encode([]rune(text))
	idx := 0
	for idx < len(units) && (units[idx] == ' ' || units[idx] == '\t' || units[idx] == '\n' || units[idx] == '\r') {
		idx++
	}
	partial := string(utf16.Decode(units[:idx])) + strings.Repeat("#", len(units)-idx)
	_, err := parseJSON(partial)
	if err == nil {
		return &SyntaxError{"strict violation"}
	}
	msg := err.Error()
	var b strings.Builder
	for i := 0; i < len(msg); {
		if msg[i] != '#' {
			b.WriteByte(msg[i])
			i++
			continue
		}
		j := i
		for j < len(msg) && msg[j] == '#' {
			j++
		}
		end := min(idx+(j-i), len(units))
		b.WriteString(string(utf16.Decode(units[idx:end])))
		i = j
	}
	return &SyntaxError{b.String()}
}
