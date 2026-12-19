package main

// POST /oauth/token: Doorkeeper (password, client credentials, refresh token grants) with the original's settings
// (tokens last a day or by application level, refresh tokens, scope "all"), and Devise checking the password (bcrypt
// with the pepper, lockable, confirmable, trackable), rules auth.02 and auth.03.

import (
	"crypto/rand"
	"encoding/base64"
	"fmt"
	"strings"

	"golang.org/x/crypto/bcrypt"
)

const (
	realm         = "Homeland"
	invalidClient = "Client authentication failed due to unknown client, no client authentication included, or unsupported authentication method."
	invalidGrant  = "The provided authorization grant is invalid, expired, revoked, does not match the redirection URI used in the authorization request, or was issued to another client."
	unsupported   = "The authorization grant type is not supported by the authorization server."
)

// tokenOut is an answer of the endpoint.
type tokenOut struct {
	status  int
	headers [][2]string
	body    *Obj
	// TokensController `render`s the answer (`Vary: Accept`); an error raised before a grant strategy exists is
	// written with `response_body =` instead.
	rendered bool
	// the password grant ran `resource_owner_from_credentials` (`warden.logout`): the session cookie is written
	sessionReset bool
}

// tokenError is Doorkeeper::OAuth::ErrorResponse: `Cache-Control: no-store` and `WWW-Authenticate`.
func tokenError(status int, e, description string) *tokenOut {
	return &tokenOut{
		status: status,
		headers: [][2]string{
			{"Cache-Control", "no-store"},
			{"Www-Authenticate", fmt.Sprintf("Bearer realm=\"%s\", error=\"%s\", error_description=\"%s\"", realm, e, description)},
		},
		body:     O("error", e, "error_description", description),
		rendered: true,
	}
}

// raised is `handle_token_exception`: no `render`, so no `Vary: Accept`.
func raised(status int, e, description string) *tokenOut {
	o := tokenError(status, e, description)
	o.rendered = false
	return o
}

func randomToken(n int) string {
	b := make([]byte, n)
	_, _ = rand.Read(b)
	return base64.RawURLEncoding.EncodeToString(b)
}

// authenticateClient is `Doorkeeper::OAuth::Client.authenticate`: client_id and client_secret, or HTTP Basic.
func authenticateClient(authorization string, hasAuth bool, params *Obj) (*Obj, error) {
	id, secret := params.V("client_id"), params.V("client_secret")
	if hasAuth && len(authorization) >= 6 && strings.EqualFold(authorization[:6], "basic ") {
		decoded := ""
		if b, err := base64.StdEncoding.DecodeString(strings.TrimSpace(authorization[6:])); err == nil {
			decoded = lossy(b)
		}
		u, s, _ := strings.Cut(decoded, ":")
		id, secret = u, s
	}
	ids, ok := id.(string)
	if !ok || ids == "" {
		return nil, nil
	}
	app, err := one("select * from oauth_applications where uid = $1", ids)
	if err != nil || app == nil {
		return nil, err
	}
	if app.V("confidential") == true {
		want, _ := app.S("secret")
		got, ok := secret.(string)
		if !ok || got != want {
			return nil, nil
		}
	}
	return app, nil
}

// expiresIn is `custom_access_token_expires_in`: by application level.
func expiresIn(app *Obj) int64 {
	switch n, _ := app.I("level"); n {
	case 1:
		return 7 * 86400
	case 2:
		return 14 * 86400
	case 3:
		return 30 * 86400
	}
	return 86400
}

// cut72: bcrypt reads at most 72 bytes of the password, as the original's bcrypt-ruby does; x/crypto refuses longer
// input, and the pepper alone is 128 characters (rule auth.02).
func cut72(s string) []byte {
	b := []byte(s)
	if len(b) > 72 {
		b = b[:72]
	}
	return b
}

// authenticateUser is `resource_owner_from_credentials` with Devise.
func authenticateUser(params *Obj) (*Obj, error) {
	login, _ := params.V("username").(string)
	login = strings.TrimSpace(login)
	password, _ := params.V("password").(string)
	if login == "" || password == "" {
		return nil, nil
	}
	user, err := one("select * from users where (lower(login) = $1 or lower(email) = $1) and state != -1 order by id limit 1", strings.ToLower(login))
	if err != nil || user == nil {
		return nil, err
	}
	hash, _ := user.S("encrypted_password")
	ok := bcrypt.CompareHashAndPassword([]byte(hash), cut72(password+devisePepper)) == nil
	id := user.IP("id")
	if !ok {
		attempts, _ := user.I("failed_attempts")
		attempts++
		t := now()
		if attempts >= maximumAttempts {
			err = exec("update users set failed_attempts = $1, locked_at = $2, unlock_token = $3, updated_at = $2 where id = $4", attempts, t, randomToken(16), id)
		} else {
			err = exec("update users set failed_attempts = $1, updated_at = $2 where id = $3", attempts, t, id)
		}
		return nil, err
	}
	if !user.Null("locked_at") || user.Null("confirmed_at") {
		return nil, nil
	}
	t := now()
	err = exec("update users set failed_attempts = 0, sign_in_count = coalesce(sign_in_count, 0) + 1, last_sign_in_at = coalesce(current_sign_in_at, $1), current_sign_in_at = $1, updated_at = $1 where id = $2", t, id)
	return user, err
}

func issueToken(authorization string, hasAuth bool, params *Obj) (*tokenOut, error) {
	grant := ""
	switch g := params.V("grant_type").(type) {
	case nil:
	case string:
		grant = g
	default:
		grant = string(railsJSON(g))
	}
	if grant == "" {
		return raised(400, "invalid_request", "Missing required parameter: grant_type."), nil
	}
	if !in(grant, "password", "client_credentials", "refresh_token", "authorization_code") {
		return raised(400, "unsupported_grant_type", unsupported), nil
	}
	out, err := granted(authorization, hasAuth, params, grant)
	if err != nil {
		return nil, err
	}
	// Doorkeeper builds the password request (and runs Devise, after `warden.logout`) before anything else answers
	out.sessionReset = grant == "password"
	return out, nil
}

func granted(authorization string, hasAuth bool, params *Obj, grant string) (*tokenOut, error) {
	// Doorkeeper builds the password request (and runs Devise) before it validates the client.
	var user *Obj
	var err error
	if grant == "password" {
		if user, err = authenticateUser(params); err != nil {
			return nil, err
		}
	}
	app, err := authenticateClient(authorization, hasAuth, params)
	if err != nil {
		return nil, err
	}
	if app == nil {
		return tokenError(401, "invalid_client", invalidClient), nil
	}
	t := now()
	var owner, refresh any
	switch grant {
	case "password":
		if user == nil {
			return tokenError(400, "invalid_grant", invalidGrant), nil
		}
		owner = user.IP("id")
		refresh = randomToken(32)
	case "refresh_token":
		rt, _ := params.V("refresh_token").(string)
		var old *Obj
		if rt != "" {
			if old, err = one("select * from oauth_access_tokens where refresh_token = $1", rt); err != nil {
				return nil, err
			}
		}
		appID, _ := app.I("id")
		if old == nil || !old.Null("revoked_at") || !eq(old.V("application_id"), appID) {
			return tokenError(400, "invalid_grant", invalidGrant), nil
		}
		if err := exec("update oauth_access_tokens set revoked_at = $1 where id = $2", t, old.IP("id")); err != nil {
			return nil, err
		}
		owner = old.IP("resource_owner_id")
		refresh = randomToken(32)
	case "authorization_code":
		return tokenError(400, "invalid_grant", invalidGrant), nil
	}
	tok := randomToken(32)
	ttl := expiresIn(app)
	if err := exec("insert into oauth_access_tokens (resource_owner_id, application_id, token, refresh_token, expires_in, created_at, scopes) values ($1,$2,$3,$4,$5,$6,$7)",
		owner, app.IP("id"), tok, refresh, ttl, t, "all"); err != nil {
		return nil, err
	}
	body := O("access_token", tok, "token_type", "Bearer", "expires_in", ttl)
	if refresh != nil {
		body.Set("refresh_token", refresh)
	}
	body.Set("scope", "all")
	body.Set("created_at", t.Unix())
	return &tokenOut{
		status:   200,
		headers:  [][2]string{{"Pragma", "no-cache"}, {"Cache-Control", "no-store"}},
		body:     body,
		rendered: true,
	}, nil
}
