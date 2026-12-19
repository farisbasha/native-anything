// Passwords (Django's PBKDF2PasswordHasher), jwt-ninja tokens with their session rows, and the original's TokenAuth
// (helpers/jwt_utils.py). Rules auth.*.
package main

import (
	"context"
	"crypto/hmac"
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"errors"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/jackc/pgx/v5"
)

const saltChars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"

func envInt(k string, d int) int {
	if v, err := strconv.Atoi(os.Getenv(k)); err == nil {
		return v
	}
	return d
}

// makePassword is Django's `make_password` with PBKDF2PasswordHasher: `pbkdf2_sha256$<iterations>$<salt>$<base64>`,
// 1,000,000 iterations in Django 5.2 and a 22-character salt (auth.01).
func makePassword(password string) (string, error) {
	iterations := envInt("PBKDF2_ITERATIONS", 1_000_000)
	b := make([]byte, 22)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	for i := range b {
		b[i] = saltChars[int(b[i])%len(saltChars)]
	}
	key, err := pbkdf2.Key(sha256.New, password, b, iterations, sha256.Size)
	if err != nil {
		return "", err
	}
	return "pbkdf2_sha256$" + strconv.Itoa(iterations) + "$" + string(b) + "$" + base64.StdEncoding.EncodeToString(key), nil
}

// checkPassword is Django's `check_password`: the iteration count comes from the stored hash; anything else never
// matches.
func checkPassword(password, encoded string) bool {
	parts := strings.Split(encoded, "$")
	if len(parts) != 4 || parts[0] != "pbkdf2_sha256" {
		return false
	}
	iterations, err := strconv.Atoi(parts[1])
	if err != nil || iterations <= 0 || strings.Trim(parts[1], "0123456789") != "" {
		return false
	}
	want, err := base64.StdEncoding.DecodeString(parts[3])
	if err != nil || len(want) == 0 {
		return false
	}
	got, err := pbkdf2.Key(sha256.New, password, []byte(parts[2]), iterations, len(want))
	return err == nil && hmac.Equal(got, want)
}

func jwtSecret() []byte { return []byte(os.Getenv("JWT_SECRET")) }

// createToken is `create_jwt_token`: a `jwt_ninja_session` row per token (`Session.create_session`), then the PyJWT
// access token (HS256) with `user_id`, `type`, `exp` and `session_id` (auth.02).
func createToken(ctx context.Context, userID int64) (string, error) {
	sb := make([]byte, 32)
	if _, err := rand.Read(sb); err != nil {
		return "", err
	}
	sessionID := base64.RawURLEncoding.EncodeToString(sb) // 43 characters: jwt_ninja_session.id is varchar(43)
	if err := insertSession(ctx, sessionID, userID, envInt("JWT_SESSION_EXPIRE_SECONDS", 365*3600)); err != nil {
		return "", err
	}
	claims := jwt.MapClaims{
		"user_id":    userID,
		"type":       "access",
		"exp":        time.Now().Unix() + int64(envInt("JWT_ACCESS_TOKEN_EXPIRE_SECONDS", 300)),
		"session_id": sessionID,
	}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(jwtSecret())
}

// decodeToken is jwt-ninja's `decode_jwt(token, JWTPayload)`: PyJWT with HS256 only and `exp` required, then the
// payload's types. false is jwt-ninja's APIError (invalid or expired token, wrong payload).
func decodeToken(token string) (userID int64, sessionID string, ok bool) {
	t, err := jwt.Parse(token, func(*jwt.Token) (any, error) { return jwtSecret(), nil },
		jwt.WithValidMethods([]string{"HS256"}), jwt.WithExpirationRequired())
	if err != nil || !t.Valid {
		return 0, "", false
	}
	c, _ := t.Claims.(jwt.MapClaims)
	kind, _ := c["type"].(string)
	if kind != "access" && kind != "refresh" {
		return 0, "", false
	}
	uid, isNum := c["user_id"].(float64)
	sid, isStr := c["session_id"].(string)
	if !isNum || uid != float64(int64(uid)) || !isStr {
		return 0, "", false
	}
	return int64(uid), sid, true
}

// errTokenInvalid is jwt-ninja's APIError: nothing in the original handles it.
var errTokenInvalid = errors.New("invalid token (jwt-ninja APIError)")

// authenticate is `TokenAuth.authenticate`: the token, then its session (present, not expired), then an active user.
func authenticate(ctx context.Context, token string) (*User, error) {
	uid, sid, ok := decodeToken(token)
	if !ok {
		return nil, errTokenInvalid
	}
	expired, err := sessionExpired(ctx, sid)
	if errors.Is(err, pgx.ErrNoRows) || err == nil && expired {
		return nil, errTokenInvalid
	}
	if err != nil {
		return nil, err
	}
	u, err := userByID(ctx, uid, true)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, errTokenInvalid
	}
	return u, err
}

// tokenAuth is `TokenAuth.__call__` (auth.03): `Token <t>` or `Bearer <t>`, case-sensitive, nothing else.
// Required (`auth=TokenAuth()`): no usable header is the 401; a bad token is an unhandled APIError, Django's HTML 500.
// Optional (`pass_even=True`): any failure is an anonymous request.
func tokenAuth(r *http.Request, required bool) (*User, error) {
	h := r.Header.Get("Authorization")
	var token string
	switch {
	case strings.HasPrefix(h, "Token "):
		token = h[len("Token "):]
	case strings.HasPrefix(h, "Bearer "):
		token = h[len("Bearer "):]
	default:
		if required {
			return nil, unauthorized()
		}
		return nil, nil
	}
	u, err := authenticate(r.Context(), token)
	if errors.Is(err, errTokenInvalid) {
		if required {
			return nil, err
		}
		return nil, nil
	}
	return u, err
}
