// The JSON API of Ruby China (Rails 8, Doorkeeper, Devise, CanCan, jbuilder) in Go: net/http and the pgx native
// interface. The rules it follows are in packs/rails-to-go of the rewrite-anything repository. Rails routes and
// answers its own way (the 404 pages, `ActionNotFound`, the catch-all `ResourceNotFound`, Doorkeeper's 401), so one
// front handler takes every request and dispatches with the original's route table; `http.ServeMux` is not used
// (rule routing.01).
package main

import (
	"embed"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"strings"
	"time"
)

//go:embed public/*.html
var public embed.FS

func publicPage(name string) []byte {
	b, _ := public.ReadFile("public/" + name)
	return b
}

func jsonAnswer(status int, v any) *answer {
	return newAnswer(status, "application/json; charset=utf-8", railsJSON(v), kindRendered)
}

func acceptsJSON(accept string) bool { return strings.Contains(strings.ToLower(accept), "json") }

// publicError is `ActionDispatch::PublicExceptions`: `public/<status>.html`, or `{status, error}` for a client that
// accepts JSON.
func publicError(accept string, status int, text string) *answer {
	if acceptsJSON(accept) {
		return newAnswer(status, "application/json; charset=UTF-8", railsJSON(O("status", int64(status), "error", text)), kindException)
	}
	name := "500.html"
	switch status {
	case 400:
		name = "400.html"
	case 404:
		name = "404.html"
	case 422:
		name = "422.html"
	}
	return newAnswer(status, "text/html; charset=UTF-8", publicPage(name), kindException)
}

// renderError is what `Api::V3::ApplicationController`'s `rescue_from`, Doorkeeper and ShowExceptions make of an
// error, with the layer each answer is made in.
func renderError(accept string, err error) *answer {
	e := asE(err)
	switch e.kind {
	case eUnauthorized:
		a := newAnswer(401, "text/html", nil, kindHead)
		// Doorkeeper::OAuth::ErrorResponse#headers
		a.header.Set("Cache-Control", "no-store")
		a.header.Set("Www-Authenticate", fmt.Sprintf(`Bearer realm="Homeland", error="invalid_token", error_description="%s"`, e.msg))
		return a
	case eParamMissing:
		return jsonAnswer(400, O("error", "ParameterInvalid", "message", e.msg))
	case eRecordInvalid:
		return jsonAnswer(400, O("error", "RecordInvalid", "message", e.msg))
	case eAccessDenied:
		msg := e.msg
		if msg == "" {
			msg = "Api::V3::ApplicationController::AccessDenied"
		}
		return jsonAnswer(403, O("error", "AccessDenied", "message", msg))
	case eNotFound:
		return jsonAnswer(404, O("error", "ResourceNotFound"))
	case eBadRequest:
		return publicError(accept, 400, "Bad Request")
	}
	log.Printf("500: %s", e.msg)
	return publicError(accept, 500, "Internal Server Error")
}

// rawTarget is the request target as the client sent it: path and query, nothing decoded or cleaned.
func rawTarget(r *http.Request) (string, string) {
	t := r.RequestURI
	if i := strings.Index(t, "://"); i >= 0 && !strings.HasPrefix(t, "/") {
		if j := strings.Index(t[i+3:], "/"); j >= 0 {
			t = t[i+3+j:]
		} else {
			t = "/"
		}
	}
	path, query, _ := strings.Cut(t, "?")
	return path, query
}

type front struct{}

// ServeHTTP is Rack::Cors (first in the stack), then the application, then the headers of the layers the answer passed.
func (front) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	path, query := rawTarget(r)
	a := preflight(r, path)
	if a == nil {
		accept := r.Header.Get("Accept")
		// `params[:format]`: a `format` query parameter or a `.ext` on the last segment (`(.:format)` in every route)
		formatParam := false
		for _, kv := range strings.Split(query, "&") {
			if k, _, _ := strings.Cut(kv, "="); k == "format" && query != "" {
				formatParam = true
			}
		}
		if strings.Contains(path[strings.LastIndex(path, "/")+1:], ".") {
			formatParam = true
		}
		_, hasOrigin := r.Header["Origin"]
		a = run(r, path, query)
		appLayers(a, accept, formatParam)
		corsLayer(a, path, hasOrigin)
	}
	for k, v := range a.header {
		w.Header()[k] = v
	}
	if _, ok := a.header["Content-Type"]; !ok {
		// no type where Rails sends none: net/http would sniff one for a body (rule headers.03)
		w.Header()["Content-Type"] = nil
	}
	w.WriteHeader(a.status)
	_, _ = w.Write(a.body)
}

// run is the application with a panic turned into the 500 page, as ShowExceptions does.
func run(r *http.Request, path, query string) (a *answer) {
	accept := r.Header.Get("Accept")
	defer func() {
		if p := recover(); p != nil {
			log.Printf("panic: %v", p)
			a = publicError(accept, 500, "Internal Server Error")
		}
	}()
	return app(r, path, query)
}

func app(r *http.Request, rawPath, query string) *answer {
	accept := r.Header.Get("Accept")
	fail := func(err error) *answer { return renderError(accept, err) }
	path := strings.TrimRight(rawPath, "/")
	if path == "" {
		path = "/"
	}
	method := strings.ToUpper(r.Method)
	if method == "HEAD" {
		method = "GET"
	}
	body, _ := io.ReadAll(io.LimitReader(r.Body, 4<<20))
	authorization, hasAuth := "", false
	if v, ok := r.Header["Authorization"]; ok && len(v) > 0 {
		authorization, hasAuth = v[0], true
	}
	contentType := r.Header.Get("Content-Type")
	if path == "/oauth/token" && method == "POST" {
		params, err := buildParams(query, contentType, body, nil)
		if err != nil {
			return fail(err)
		}
		o, err := issueToken(authorization, hasAuth, params)
		if err != nil {
			return fail(err)
		}
		k := kindHead
		if o.rendered {
			k = kindRendered
		}
		a := newAnswer(o.status, "application/json; charset=utf-8", railsJSON(o.body), k)
		for _, h := range o.headers {
			a.header.Set(h[0], h[1])
		}
		if o.sessionReset {
			sessionCookie(a)
		}
		return a
	}
	rt, routeParams, hit, err := match(path, method)
	if err != nil {
		return fail(err)
	}
	if !hit {
		segs := strings.Split(path, "/")
		if len(segs) == 2 && segs[1] != "" {
			// the web application's routes: a single path segment is a user page there. UsersController#show: the
			// before_action sets the user_id cookie, then `head :not_found` for JSON
			ct := ""
			if acceptsJSON(accept) {
				ct = "application/json"
			}
			a := newAnswer(404, ct, nil, kindHead)
			userIDCookie(a)
			return a
		}
		// any other path outside /api: the web app's last route, `match "*path", to: "home#error_404"`, whose
		// `render_optional_error_file` answers a JSON client with `render body: nil` (404, empty, text/plain); the HTML
		// error page for a browser is not ported (packs/rails-to-axum headers.07)
		if !strings.HasPrefix(path, "/api/") && acceptsJSON(accept) {
			return newAnswer(404, "text/plain; charset=utf-8", nil, kindRendered)
		}
		return publicError(accept, 404, "Not Found")
	}
	if rt.h == nil {
		return publicError(accept, 404, "Not Found")
	}
	c := &Ctx{method: method, authorization: authorization, hasAuth: hasAuth, query: query, contentType: contentType, body: body, route: routeParams}
	// ApplicationController's before_action (`Current.user = current_user`) looks the token up first
	if _, err := c.DoorkeeperToken(); err != nil {
		return fail(err)
	}
	out, err := rt.h(c)
	if err != nil {
		return fail(err)
	}
	return jsonAnswer(200, out)
}

func main() {
	url := env("DATABASE_URL", "postgres://postgres:postgres@127.0.0.1:5432/homeland")
	if err := openDB(url); err != nil {
		log.Fatalf("create the tables: %v", err)
	}
	port := env("PORT", "3000")
	srv := &http.Server{Addr: "0.0.0.0:" + port, Handler: front{}, ReadHeaderTimeout: 10 * time.Second}
	fmt.Println("listening on", port)
	if err := srv.ListenAndServe(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
