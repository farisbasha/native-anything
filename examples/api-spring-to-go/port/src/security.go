package main

import (
	"context"
	"database/sql"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"

	"realworld-go-port/src/store"
)

// User is a row of `users` (the original's User entity).
type User struct {
	ID       string
	Username *string
	Email    *string
	Password *string
	Bio      *string
	Image    *string
}

// The original's default secret (application.properties `jwt.secret`) and session time.
var jwtSecret = []byte("nRvyYC4soFxBdZ-F-5Nnzz5USXstR1YylsTd-mA0aKtI9HUlriGrtkf-TiuDapkLiUCogO3JOK7kwZisrHp6wA")

const sessionTime = 86400 * time.Second

// toToken is DefaultJwtService.toToken: HS512, subject = user id, expiry in 24 h.
func toToken(u *User) string {
	t := jwt.NewWithClaims(jwt.SigningMethodHS512, jwt.RegisteredClaims{
		Subject:   u.ID,
		ExpiresAt: jwt.NewNumericDate(time.Now().Add(sessionTime)),
	})
	s, err := t.SignedString(jwtSecret)
	if err != nil {
		panic(err)
	}
	return s
}

// subjectOf is DefaultJwtService.getSubFromToken: the subject of a valid HS512 token, else "".
func subjectOf(token string) string {
	claims := jwt.RegisteredClaims{}
	_, err := jwt.ParseWithClaims(token, &claims, func(*jwt.Token) (any, error) { return jwtSecret, nil },
		jwt.WithValidMethods([]string{"HS512"}))
	if err != nil {
		return ""
	}
	return claims.Subject
}

// tokenOf is `header.split(" ")[1]` in Java: trailing empty strings are dropped, the scheme is never checked.
func tokenOf(header []string) *string {
	if len(header) == 0 {
		return nil
	}
	parts := strings.Split(header[0], " ")
	for len(parts) > 0 && parts[len(parts)-1] == "" {
		parts = parts[:len(parts)-1]
	}
	if len(parts) < 2 {
		return nil
	}
	return &parts[1]
}

func userFromRow(id string, username, email, password, bio, image *string) *User {
	return &User{ID: id, Username: username, Email: email, Password: password, Bio: bio, Image: image}
}

// findUser looks a user up by one column; nil when there is none (or the value is null).
func (a *App) findUser(ctx context.Context, column string, value *string) (*User, error) {
	if value == nil {
		return nil, nil
	}
	var u *User
	var err error
	switch column {
	case "id":
		var r store.UserByIDRow
		r, err = a.q.UserByID(ctx, *value)
		u = userFromRow(r.ID, r.Username, r.Email, r.Password, r.Bio, r.Image)
	case "username":
		var r store.UserByUsernameRow
		r, err = a.q.UserByUsername(ctx, value)
		u = userFromRow(r.ID, r.Username, r.Email, r.Password, r.Bio, r.Image)
	case "email":
		var r store.UserByEmailRow
		r, err = a.q.UserByEmail(ctx, value)
		u = userFromRow(r.ID, r.Username, r.Email, r.Password, r.Bio, r.Image)
	}
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return u, nil
}

type principalKey struct{}

// principal is `@AuthenticationPrincipal User`: nil on a public route without a valid token.
func principal(r *http.Request) *User {
	u, _ := r.Context().Value(principalKey{}).(*User)
	return u
}

// authenticate is JwtTokenFilter: a valid token of an existing user authenticates the request, anything else leaves
// it anonymous.
func (a *App) authenticate(r *http.Request) (*User, error) {
	token := tokenOf(r.Header.Values("Authorization"))
	if token == nil {
		return nil, nil
	}
	sub := subjectOf(*token)
	if sub == "" {
		return nil, nil
	}
	return a.findUser(r.Context(), "id", &sub)
}

type permit struct {
	method  string // "" = any method
	matches func(path string) bool
}

func exactly(p string) func(string) bool { return func(path string) bool { return path == p } }
func rootOrBelow(p string) func(string) bool {
	return func(path string) bool { return path == p || strings.HasPrefix(path, p+"/") }
}

// permitAll is WebSecurityConfig: `antMatchers(...).permitAll()`; `GET /articles/feed` is excluded first.
var permitAll = []permit{
	{"", rootOrBelow("/graphiql")},
	{"", rootOrBelow("/graphql")},
	{http.MethodPost, exactly("/users")},
	{http.MethodPost, exactly("/users/login")},
	{http.MethodGet, rootOrBelow("/articles")},
	{http.MethodGet, rootOrBelow("/profiles")},
	{http.MethodGet, exactly("/tags")},
}

// allowedAnonymously is the security gate, decided on the raw path before any routing: an unknown route or a wrong
// method without a valid token is a 401, never a 404 or 405.
func allowedAnonymously(method, rawPath string) bool {
	if method == http.MethodOptions {
		return true
	}
	if method == http.MethodGet && rawPath == "/articles/feed" {
		return false
	}
	for _, p := range permitAll {
		if (p.method == "" || p.method == method) && p.matches(rawPath) {
			return true
		}
	}
	return false
}
