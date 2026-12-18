package main

// The original's hand-written token (`app/Jwt/*`, `app/Auth/JwtGuard.php`), rules auth.01 to auth.04:
// `base64(header).base64(claims).base64(hex(hmac-sha256))` with standard padded base64, signed with the raw
// `APP_KEY` string. The validator re-encodes the header (the configured defaults merged with the token's) and the
// claims to sign them, checks `alg` and `typ`, a non-zero `exp` not in the past, and that the subject exists.
// `Generator::token` reads `iat` after `addSeconds` moved `$now`, so `iat` equals `exp`.

import (
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"os"
	"strconv"
	"strings"
	"time"
)

func jwtSecret() string { return os.Getenv("JWT_SECRET") }

func jwtExpiration() int64 {
	if n, err := strconv.ParseInt(os.Getenv("JWT_EXPIRATION"), 10, 64); err == nil {
		return n
	}
	return 3600
}

func hmacHex(data string) string {
	m := hmac.New(sha256.New, []byte(jwtSecret()))
	m.Write([]byte(data))
	return hex.EncodeToString(m.Sum(nil))
}

func encodeData(header, claims *Obj) string {
	return base64.StdEncoding.EncodeToString(phpEncode(header)) + "." + base64.StdEncoding.EncodeToString(phpEncode(claims))
}

// defaultHeader is config/jwt.php `headers`; `Token` merges a parsed header over it (`array_merge`).
func defaultHeader() *Obj { return obj("alg", "HS256", "typ", "JWT") }

// issueToken is `Jwt\Generator::token($user)`.
func issueToken(userID int64) string {
	exp := time.Now().Unix() + jwtExpiration()
	claims := obj("sub", userID, "iat", exp, "exp", exp)
	data := encodeData(defaultHeader(), claims)
	return data + "." + base64.StdEncoding.EncodeToString([]byte(hmacHex(data)))
}

// b64Strict is PHP's `base64_decode($s, true)`: only the alphabet and `=`; padding may be missing.
func b64Strict(s string) ([]byte, bool) {
	t := strings.TrimRight(s, "=")
	if len(s)-len(t) > 2 {
		return nil, false
	}
	for i := 0; i < len(t); i++ {
		c := t[i]
		if !(c >= 'A' && c <= 'Z' || c >= 'a' && c <= 'z' || c >= '0' && c <= '9' || c == '+' || c == '/') {
			return nil, false
		}
	}
	if len(t)%4 == 1 {
		return nil, false
	}
	return lenientB64(t)
}

// lenientB64 decodes the alphabet like PHP: trailing bits that do not make a byte are dropped.
func lenientB64(t string) ([]byte, bool) {
	const alpha = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
	var out []byte
	var acc, bits uint
	for i := 0; i < len(t); i++ {
		acc = acc<<6 | uint(strings.IndexByte(alpha, t[i]))
		bits += 6
		if bits >= 8 {
			bits -= 8
			out = append(out, byte(acc>>bits))
		}
	}
	return out, true
}

// errTypeError is the original's TypeError for a token whose header or claims decode to a scalar (`array $headers`):
// not caught by the guard, so a 500.
var errTypeError = errors.New("Token::__construct(): argument must be of type ?array")

// tokenSubject is `Jwt\Parser::parse` then `Jwt\Validator::validate` up to the subject; the caller checks that it
// exists. (nil, nil) is "no user".
func tokenSubject(token string) (any, error) {
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return nil, nil
	}
	var dec [3][]byte
	for i, p := range parts {
		b, ok := b64Strict(p)
		if !ok {
			return nil, nil
		}
		dec[i] = b
	}
	hv, ok1 := decodeJSON(dec[0])
	cv, ok2 := decodeJSON(dec[1])
	if !ok1 || !ok2 {
		return nil, nil // JsonException
	}
	header := defaultHeader()
	switch h := hv.(type) {
	case nil:
	case *Obj:
		for _, k := range h.Keys() {
			v, _ := h.Get(k)
			header.Set(k, v)
		}
	case []any:
		for i, v := range h {
			header.Set(strconv.Itoa(i), v)
		}
	default:
		return nil, errTypeError
	}
	claims := newObj()
	switch c := cv.(type) {
	case nil:
	case *Obj:
		claims = c
	case []any:
		claims = listToObj(c)
	default:
		return nil, errTypeError
	}
	expected := hmacHex(encodeData(header, claims))
	if subtle.ConstantTimeCompare([]byte(expected), dec[2]) != 1 {
		return nil, nil
	}
	if alg, _ := header.Get("alg"); alg != "HS256" {
		return nil, nil
	}
	if typ, _ := header.Get("typ"); typ != "JWT" {
		return nil, nil
	}
	expV, _ := claims.Get("exp")
	exp := phpInt(expV)
	if exp == 0 || time.Unix(exp, 0).Before(time.Now()) {
		return nil, nil
	}
	sub, _ := claims.Get("sub")
	return sub, nil
}

// subjectID: the subject as a users.id, when it is one.
func subjectID(sub any) (int64, bool) {
	switch x := sub.(type) {
	case json.Number:
		if isPHPInt(x) {
			n, _ := strconv.ParseInt(string(x), 10, 64)
			return n, true
		}
	case string:
		if x != "" && strings.Trim(x, "0123456789") == "" {
			n, err := strconv.ParseInt(x, 10, 64)
			return n, err == nil
		}
	}
	return 0, false
}
