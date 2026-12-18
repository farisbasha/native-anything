package main

// PHP value semantics the original relies on: how decoded JSON looks to PHP (`is_string`, `is_numeric`, string
// casts, truthiness, `(int)`), and `filter_var(..., FILTER_VALIDATE_INT)` (rule php.05 of packs/laravel-to-go).

import (
	"encoding/json"
	"math"
	"strconv"
	"strings"
	"unicode/utf8"
)

// isPHPInt: json_decode gives an int for a number without fraction or exponent that fits in 64 bits, a float otherwise.
func isPHPInt(n json.Number) bool {
	if strings.ContainsAny(string(n), ".eE") {
		return false
	}
	_, err := strconv.ParseInt(string(n), 10, 64)
	return err == nil
}

func numFloat(n json.Number) float64 {
	f, _ := strconv.ParseFloat(string(n), 64)
	return f
}

// phpString is `(string) $value` for a scalar.
func phpString(v any) string {
	switch x := v.(type) {
	case nil:
		return ""
	case bool:
		if x {
			return "1"
		}
		return ""
	case json.Number:
		if isPHPInt(x) {
			return string(x)
		}
		f := numFloat(x)
		if f == math.Trunc(f) && math.Abs(f) < 1e15 {
			return strconv.FormatInt(int64(f), 10)
		}
		return strconv.FormatFloat(f, 'G', 14, 64)
	case string:
		return x
	default:
		return "Array"
	}
}

func isWS(r rune) bool {
	switch r {
	case ' ', '\t', '\n', '\r', '\v', '\f':
		return true
	}
	return false
}

// numericString is PHP 8's `is_numeric` for a string (leading and trailing whitespace allowed): its value, or false.
func numericString(s string) (float64, bool) {
	t := strings.TrimFunc(s, isWS)
	i, n := 0, len(t)
	if i < n && (t[i] == '+' || t[i] == '-') {
		i++
	}
	start, digits := i, 0
	for i < n && t[i] >= '0' && t[i] <= '9' {
		i++
	}
	digits = i - start
	if i < n && t[i] == '.' {
		i++
		f := i
		for i < n && t[i] >= '0' && t[i] <= '9' {
			i++
		}
		digits += i - f
	}
	if digits == 0 {
		return 0, false
	}
	if i < n && (t[i] == 'e' || t[i] == 'E') {
		j := i + 1
		if j < n && (t[j] == '+' || t[j] == '-') {
			j++
		}
		e := j
		for j < n && t[j] >= '0' && t[j] <= '9' {
			j++
		}
		if j > e {
			i = j
		}
	}
	if i != n {
		return 0, false
	}
	f, err := strconv.ParseFloat(t, 64)
	return f, err == nil
}

func isNumeric(v any) bool {
	switch x := v.(type) {
	case json.Number:
		return true
	case string:
		_, ok := numericString(x)
		return ok
	}
	return false
}

// filterInt is `filter_var($v, FILTER_VALIDATE_INT)`: no leading zeros, an optional sign, `true` is 1, a float only
// when it has no fraction.
func filterInt(v any) (int64, bool) {
	var s string
	switch x := v.(type) {
	case nil, []any, *Obj:
		return 0, false
	case json.Number:
		if !isPHPInt(x) {
			f := numFloat(x)
			if f != math.Trunc(f) || math.IsInf(f, 0) || math.Abs(f) >= 9.2e18 {
				return 0, false
			}
			return int64(f), true
		}
		s = string(x)
	default:
		s = phpString(x)
	}
	t := strings.Trim(s, " \t\n\r\v\x00")
	neg := false
	if t != "" && (t[0] == '-' || t[0] == '+') {
		neg = t[0] == '-'
		t = t[1:]
	}
	if t == "" || (len(t) > 1 && t[0] == '0') {
		return 0, false
	}
	for i := 0; i < len(t); i++ {
		if t[i] < '0' || t[i] > '9' {
			return 0, false
		}
	}
	n, err := strconv.ParseInt(t, 10, 64)
	if err != nil {
		return 0, false
	}
	if neg {
		n = -n
	}
	return n, true
}

// phpInt is `(int) $value`.
func phpInt(v any) int64 {
	switch x := v.(type) {
	case bool:
		if x {
			return 1
		}
		return 0
	case json.Number:
		if isPHPInt(x) {
			n, _ := strconv.ParseInt(string(x), 10, 64)
			return n
		}
		return int64(numFloat(x))
	case string:
		return intPrefix(x)
	}
	return 0
}

// intPrefix: `(int) "12abc"` is 12, `(int) "1e3"` is 1000, `(int) "abc"` is 0.
func intPrefix(s string) int64 {
	t := strings.TrimLeftFunc(s, isWS)
	i, n := 0, len(t)
	if i < n && (t[i] == '+' || t[i] == '-') {
		i++
	}
	for i < n && t[i] >= '0' && t[i] <= '9' {
		i++
	}
	j, float := i, false
	if j < n && t[j] == '.' {
		j++
		for j < n && t[j] >= '0' && t[j] <= '9' {
			j++
		}
		float = true
	}
	if j < n && (t[j] == 'e' || t[j] == 'E') {
		k := j + 1
		if k < n && (t[k] == '+' || t[k] == '-') {
			k++
		}
		e := k
		for k < n && t[k] >= '0' && t[k] <= '9' {
			k++
		}
		if k > e {
			j, float = k, true
		}
	}
	if float {
		f, err := strconv.ParseFloat(t[:j], 64)
		if err != nil {
			return 0
		}
		return int64(f)
	}
	v, _ := strconv.ParseInt(t[:i], 10, 64)
	return v
}

// truthy is PHP truthiness: "" and "0" are false, an empty array is false.
func truthy(v any) bool {
	switch x := v.(type) {
	case nil:
		return false
	case bool:
		return x
	case json.Number:
		return numFloat(x) != 0
	case string:
		return x != "" && x != "0"
	case []any:
		return len(x) > 0
	case *Obj:
		return x.Len() > 0
	}
	return true
}

// size is what `max` and `min` measure: the number with a numeric rule, the count of an array, else `mb_strlen`.
func size(v any, numericRule bool) float64 {
	if numericRule && isNumeric(v) {
		switch x := v.(type) {
		case json.Number:
			return numFloat(x)
		case string:
			f, _ := numericString(x)
			return f
		}
	}
	switch x := v.(type) {
	case []any:
		return float64(len(x))
	case *Obj:
		return float64(x.Len())
	}
	return float64(utf8.RuneCountInString(phpString(v)))
}
