package main

// The headers the original's stack adds around the controllers (Rails 8.0.3, Rack 3, rack-cors 3.0, Doorkeeper, the
// original's config). Which ones an answer gets depends on how far into the stack it was made, so every answer says
// that with a kind, and the front handler adds them (rules headers.01 to headers.03, the Rails side in
// packs/rails-to-axum/mappings/headers.md).

import (
	"crypto/rand"
	"encoding/base64"
	"net/http"
	"strings"
	"time"
)

type kind int

const (
	// a controller's (or Doorkeeper's) `render`: default headers, `Vary: Accept`, Rack::ETag
	kindRendered kind = iota
	// an `ActionDispatch::Response` without `render` (`head`, Doorkeeper's `response_body =`): default headers and
	// Rack::ETag, no `Vary: Accept`
	kindHead
	// `ActionDispatch::ShowExceptions` + `PublicExceptions` (routing 404, parse errors, 500): outside both
	kindException
)

// answer is a response before it is written: net/http writes headers at the first byte, so the layers work on this.
type answer struct {
	status int
	header http.Header
	body   []byte
	kind   kind
}

func newAnswer(status int, contentType string, body []byte, k kind) *answer {
	a := &answer{status: status, header: http.Header{}, body: body, kind: k}
	if contentType != "" {
		a.header.Set("Content-Type", contentType)
	}
	return a
}

func setDefault(h http.Header, k, v string) {
	if _, ok := h[http.CanonicalHeaderKey(k)]; !ok {
		h.Set(k, v)
	}
}

// defaultHeaders is `config.action_dispatch.default_headers` of Rails 8.0 (load_defaults 8.0).
func defaultHeaders(h http.Header) {
	setDefault(h, "X-Frame-Options", "SAMEORIGIN")
	setDefault(h, "X-Xss-Protection", "0")
	setDefault(h, "X-Content-Type-Options", "nosniff")
	setDefault(h, "X-Permitted-Cross-Domain-Policies", "none")
	setDefault(h, "Referrer-Policy", "strict-origin-when-cross-origin")
}

// browserLike is `BROWSER_LIKE_ACCEPTS = /,\s*\*\/\*|\*\/\*\s*,/`.
func browserLike(accept string) bool {
	for i := 0; ; {
		j := strings.Index(accept[i:], "*/*")
		if j < 0 {
			return false
		}
		at := i + j
		if strings.HasSuffix(strings.TrimRight(accept[:at], " \t\r\n\f\v"), ",") || strings.HasPrefix(strings.TrimLeft(accept[at+3:], " \t\r\n\f\v"), ",") {
			return true
		}
		i = at + 1
	}
}

// varyAccept is `AbstractController::Rendering#_set_vary_header`: `Vary: Accept` when no `Vary` is set and
// `request.should_apply_vary_header?` (no `format` parameter, an `Accept` that is present and not browser-like).
func varyAccept(h http.Header, accept string, formatParam bool) {
	if _, ok := h["Vary"]; ok || formatParam || accept == "" || browserLike(accept) {
		return
	}
	h.Set("Vary", "Accept")
}

// rackETag is Rack::ETag as Rails configures it: a 200 or 201 with a body gets `max-age=0, private,
// must-revalidate` (and a weak ETag, not ported), anything else `no-cache`; an own `Cache-Control` is kept.
func rackETag(h http.Header, status, bodyLen int) {
	v := "no-cache"
	if (status == 200 || status == 201) && bodyLen > 0 {
		v = "max-age=0, private, must-revalidate"
	}
	setDefault(h, "Cache-Control", v)
}

// appLayers adds the headers of the original's stack for an answer of its kind.
func appLayers(a *answer, accept string, formatParam bool) {
	if a.kind == kindException {
		return
	}
	if a.kind == kindRendered {
		varyAccept(a.header, accept, formatParam)
	}
	rackETag(a.header, a.status, len(a.body))
	defaultHeaders(a.header)
}

// corsResource is config/initializers/cors.rb: rack-cors first in the stack, `origins "*"`, resources `/api/*` and
// `/oauth/*` with `headers: :any` and methods get, post, put, delete, destroy.
func corsResource(path string) bool {
	return strings.HasPrefix(path, "/api/") || strings.HasPrefix(path, "/oauth/")
}

func corsHeaders(h http.Header) {
	h.Set("Access-Control-Allow-Origin", "*")
	h.Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, DESTROY")
	h.Set("Access-Control-Expose-Headers", "")
	h.Set("Access-Control-Max-Age", "7200")
}

// preflight is `Rack::Cors#call` for OPTIONS with `Origin` and `Access-Control-Request-Method`: answered before the
// application, 200 with no body; the CORS headers only when a resource matches and allows the method.
func preflight(r *http.Request, path string) *answer {
	if _, ok := r.Header["Origin"]; r.Method != http.MethodOptions || !ok {
		return nil
	}
	acrm, ok := r.Header["Access-Control-Request-Method"]
	if !ok {
		return nil
	}
	a := newAnswer(200, "", nil, kindException)
	if corsResource(path) && len(acrm) > 0 && in(strings.ToLower(acrm[0]), "get", "post", "put", "delete", "destroy") {
		corsHeaders(a.header)
		if asked, ok := r.Header["Access-Control-Request-Headers"]; ok && len(asked) > 0 {
			a.header.Set("Access-Control-Allow-Headers", asked[0])
		}
	}
	return a
}

// corsLayer is `Rack::Cors#call` after the application: with an `Origin` on a resource path, its headers under the
// answer's own; on a resource path, `Origin` appended to `Vary` whether or not the request had one.
func corsLayer(a *answer, path string, hasOrigin bool) {
	if !corsResource(path) {
		return
	}
	if hasOrigin {
		add := http.Header{}
		corsHeaders(add)
		for k, v := range add {
			if _, ok := a.header[k]; !ok {
				a.header[k] = v
			}
		}
	}
	names := []string{}
	for _, v := range a.header.Values("Vary") {
		for _, x := range strings.Split(v, ",") {
			if x = strings.TrimSpace(x); x != "" {
				names = append(names, x)
			}
		}
	}
	if !in("Origin", names...) {
		names = append(names, "Origin")
	}
	a.header.Set("Vary", strings.Join(names, ", "))
}

func opaque(n int) string {
	b := make([]byte, n)
	_, _ = rand.Read(b)
	return base64.RawURLEncoding.EncodeToString(b)
}

// sessionCookie: Doorkeeper's `resource_owner_from_credentials` (config/initializers/doorkeeper.rb) calls
// `warden.logout(:user)`, which resets the session: the cookie store writes it back. session_store.rb: key
// `_homeland_session`, `expire_after: 90 days`; Rails' cookie defaults: path `/`, HttpOnly, SameSite=Lax. The port keeps
// no session, so the value is an opaque token that stands for an empty session.
func sessionCookie(a *answer) {
	exp := time.Now().UTC().Add(90 * 24 * time.Hour).Format("Mon, 02 Jan 2006 15:04:05 GMT")
	a.header.Add("Set-Cookie", "_homeland_session="+opaque(48)+"; path=/; expires="+exp+"; httponly; samesite=lax")
}

// userIDCookie is ApplicationController's `before_action`: `cookies.signed[:user_id] = current_user.try(:id)`, a
// session cookie with Rails' defaults. Signed nil for an anonymous visitor; the port signs nothing, so it is opaque.
func userIDCookie(a *answer) {
	a.header.Add("Set-Cookie", "user_id="+opaque(24)+"; path=/; samesite=lax")
}
