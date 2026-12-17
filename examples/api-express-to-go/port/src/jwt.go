package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"crypto/sha512"
	"encoding/base64"
	"hash"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// jsonwebtoken 9 with a string secret, as the original uses it: sign HS256 with {username, email, iat}, verify with
// the HS algorithms. The error texts are the original's 500 bodies.

// JWTError is a jsonwebtoken JsonWebTokenError (or TokenExpiredError, NotBeforeError).
type JWTError struct{ msg string }

func (e *JWTError) Error() string { return e.msg }

func jwtKey() []byte { return []byte(envOr("JWT_KEY", "")) }

func b64url(b []byte) string { return base64.RawURLEncoding.EncodeToString(b) }

// jwtSign is jwt.sign({ username, email }, key): undefined fields are dropped by JSON.stringify.
func jwtSign(username, email any) string {
	var payload strings.Builder
	payload.WriteByte('{')
	first := true
	add := func(k string, v any) {
		if v == undefined {
			return
		}
		if !first {
			payload.WriteByte(',')
		}
		first = false
		payload.WriteString(strconv.Quote(k) + ":" + jsonText(v))
	}
	add("username", username)
	add("email", email)
	add("iat", float64(time.Now().Unix()))
	payload.WriteByte('}')
	head := b64url([]byte(`{"alg":"HS256","typ":"JWT"}`))
	body := b64url([]byte(payload.String()))
	mac := hmac.New(sha256.New, jwtKey())
	mac.Write([]byte(head + "." + body))
	return head + "." + body + "." + b64url(mac.Sum(nil))
}

var jwsShape = regexp.MustCompile(`^[a-zA-Z0-9\-_]+?\.[a-zA-Z0-9\-_]+?\.([a-zA-Z0-9\-_]+)?$`)

// latin1 is Buffer.toString('binary').
func latin1(b []byte) string {
	r := make([]rune, len(b))
	for i, c := range b {
		r[i] = rune(c)
	}
	return string(r)
}

// b64Loose is Buffer.from(s, 'base64'): it accepts url-safe characters and stops at what it cannot read.
func b64Loose(s string) []byte {
	s = strings.NewReplacer("-", "+", "_", "/").Replace(strings.TrimRight(s, "="))
	for len(s)%4 == 1 {
		s = s[:len(s)-1]
	}
	b, err := base64.RawStdEncoding.DecodeString(s)
	if err != nil {
		return nil
	}
	return b
}

// jwtVerify is jwt.verify(token, key) with the default options: it returns the payload (a parsed object, or the raw
// payload text when it is not a JSON object).
func jwtVerify(token string) (any, error) {
	if token == "" {
		return nil, &JWTError{"jwt must be provided"}
	}
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return nil, &JWTError{"jwt malformed"}
	}
	// jws.decode: the shape, then a header that JSON.parse accepts and that is truthy
	if !jwsShape.MatchString(token) {
		return nil, &JWTError{"invalid token"}
	}
	header, err := parseJSON(latin1(b64Loose(parts[0])))
	if err != nil || !truthy(header) {
		return nil, &JWTError{"invalid token"}
	}
	payloadText := latin1(b64Loose(parts[1]))
	var payload any = payloadText
	if typ := get(header, "typ"); typ == "JWT" {
		p, err := parseJSON(payloadText)
		if err != nil {
			return nil, &JWTError{"invalid token"}
		}
		payload = p
	}
	if s, ok := payload.(string); ok {
		if p, err := parseJSON(s); err == nil {
			if _, isObj := p.(*Object); isObj {
				payload = p
			}
		}
	}
	if strings.TrimSpace(parts[2]) == "" {
		return nil, &JWTError{"jwt signature is required"}
	}
	alg, _ := get(header, "alg").(string)
	var h func() hash.Hash
	switch alg {
	case "HS256":
		h = sha256.New
	case "HS384":
		h = sha512.New384
	case "HS512":
		h = sha512.New
	default:
		return nil, &JWTError{"invalid algorithm"}
	}
	mac := hmac.New(h, jwtKey())
	mac.Write([]byte(parts[0] + "." + parts[1]))
	if !hmac.Equal([]byte(b64url(mac.Sum(nil))), []byte(parts[2])) {
		return nil, &JWTError{"invalid signature"}
	}
	now := float64(time.Now().Unix())
	if nbf := get(payload, "nbf"); nbf != undefined {
		n, ok := nbf.(float64)
		if !ok {
			return nil, &JWTError{"invalid nbf value"}
		}
		if n > now {
			return nil, &JWTError{"jwt not active"}
		}
	}
	if exp := get(payload, "exp"); exp != undefined {
		n, ok := exp.(float64)
		if !ok {
			return nil, &JWTError{"invalid exp value"}
		}
		if now >= n {
			return nil, &JWTError{"jwt expired"}
		}
	}
	return payload, nil
}
