// Command realworld-go-port is a Go port of gothinkster/spring-boot-realworld-example-app (the REST part), written for
// rewrite-anything's API proof. Standard library net/http routing (Go 1.22 method patterns), SQLite through sqlc and
// database/sql, log/slog.
package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"path"
	"slices"
	"strings"

	"realworld-go-port/src/store"
)

// route is one controller method of the original. The table is also what 405 (with Allow) and OPTIONS are built
// from, in this order.
type route struct {
	method  string
	pattern string
	handle  func(a *App) endpoint
}

var routes = []route{
	{"POST", "/users", func(a *App) endpoint { return a.register }},
	{"POST", "/users/login", func(a *App) endpoint { return a.login }},
	{"GET", "/user", func(a *App) endpoint { return a.currentUser }},
	{"PUT", "/user", func(a *App) endpoint { return a.updateCurrentUser }},
	{"POST", "/articles", func(a *App) endpoint { return a.createArticleHandler }},
	{"GET", "/articles", func(a *App) endpoint { return a.listArticles }},
	{"GET", "/articles/feed", func(a *App) endpoint { return a.feed }},
	{"GET", "/articles/{slug}", func(a *App) endpoint { return a.getArticle }},
	{"PUT", "/articles/{slug}", func(a *App) endpoint { return a.updateArticleHandler }},
	{"DELETE", "/articles/{slug}", func(a *App) endpoint { return a.deleteArticle }},
	{"POST", "/articles/{slug}/favorite", func(a *App) endpoint { return a.favorite }},
	{"DELETE", "/articles/{slug}/favorite", func(a *App) endpoint { return a.unfavorite }},
	{"POST", "/articles/{slug}/comments", func(a *App) endpoint { return a.createCommentHandler }},
	{"GET", "/articles/{slug}/comments", func(a *App) endpoint { return a.listComments }},
	{"DELETE", "/articles/{slug}/comments/{id}", func(a *App) endpoint { return a.deleteComment }},
	{"GET", "/profiles/{username}", func(a *App) endpoint { return a.getProfile }},
	{"POST", "/profiles/{username}/follow", func(a *App) endpoint { return a.follow }},
	{"DELETE", "/profiles/{username}/follow", func(a *App) endpoint { return a.unfollow }},
	{"GET", "/tags", func(a *App) endpoint { return a.tags }},
}

// matchesPattern tests a raw path against a route pattern: a `{name}` is one non-empty segment.
func matchesPattern(pattern, rawPath string) bool {
	ps, xs := strings.Split(pattern, "/"), strings.Split(rawPath, "/")
	if len(ps) != len(xs) {
		return false
	}
	for i, p := range ps {
		if strings.HasPrefix(p, "{") {
			if xs[i] == "" {
				return false
			}
		} else if p != xs[i] {
			return false
		}
	}
	return true
}

func allowedMethods(rawPath string) []string {
	var out []string
	for _, rt := range routes {
		if matchesPattern(rt.pattern, rawPath) {
			out = append(out, rt.method)
		}
	}
	return out
}

type server struct {
	app *App
	mux *http.ServeMux
	log *slog.Logger
}

func (s *server) adapt(e endpoint) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		status, body, err := e(r)
		if err != nil {
			s.fail(w, r, err)
			return
		}
		if status == http.StatusNoContent {
			w.WriteHeader(status)
			return
		}
		writeJSON(w, status, body)
	}
}

func (s *server) fail(w http.ResponseWriter, r *http.Request, err error) {
	var f *HTTPFail
	if errors.As(err, &f) {
		sendFail(w, r, f)
		return
	}
	s.log.Error("request failed", "method", r.Method, "path", r.URL.Path, "err", err)
	sendFail(w, r, bootError(http.StatusInternalServerError))
}

// ServeHTTP runs what Spring runs before MVC (the CORS filter, the token filter, then the security gate), then
// routes.
func (s *server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	defer func() {
		if v := recover(); v != nil {
			s.log.Error("panic", "method", r.Method, "path", r.URL.Path, "panic", v)
			sendFail(w, r, bootError(http.StatusInternalServerError))
		}
	}()
	if containerRejects(w, r) {
		return
	}
	if firewallRejects(r) {
		w.WriteHeader(http.StatusUnauthorized)
		return
	}
	// Spring Security's HeaderWriterFilter sits before CorsFilter: every answer from here on carries its headers.
	writeSecurityHeaders(w.Header())
	// Spring Security's CorsFilter runs first: Vary on every response, a preflight answered here.
	if applyCORS(w, r) {
		return
	}
	user, err := s.app.authenticate(r)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	raw := r.URL.EscapedPath()
	if user == nil && !allowedAnonymously(r.Method, raw) {
		sendFail(w, r, unauthorized())
		return
	}
	r = r.WithContext(context.WithValue(r.Context(), principalKey{}, user))
	// OPTIONS on a route the original has: Spring MVC answers 200 with Allow and no body.
	if r.Method == http.MethodOptions {
		if allowed := allowedMethods(raw); len(allowed) > 0 {
			var list []string
			if slices.Contains(allowed, "GET") {
				list = append(list, "GET", "HEAD")
			}
			for _, m := range append(allowed, "OPTIONS") {
				if !slices.Contains(list, m) {
					list = append(list, m)
				}
			}
			w.Header().Set("Allow", strings.Join(list, ","))
			w.WriteHeader(http.StatusOK)
			return
		}
	}
	// One trailing slash matches the route without it; anything ServeMux would clean or redirect is not a route.
	routed := raw
	if len(routed) > 1 && strings.HasSuffix(routed, "/") {
		routed = routed[:len(routed)-1]
	}
	if path.Clean(routed) == routed {
		r2 := r.Clone(r.Context())
		r2.URL.Path = strings.TrimSuffix(r.URL.Path, "/")
		if r2.URL.Path == "" {
			r2.URL.Path = "/"
		}
		r2.URL.RawPath = ""
		if r.URL.RawPath != "" {
			r2.URL.RawPath = routed
		}
		if _, pattern := s.mux.Handler(r2); pattern != "" {
			s.mux.ServeHTTP(w, r2)
			return
		}
	}
	// No route for this method: 405 with Allow when the path exists, else Spring Boot's 404 page.
	if allowed := allowedMethods(routed); len(allowed) > 0 {
		sendFail(w, r, &HTTPFail{Status: http.StatusMethodNotAllowed, Headers: map[string]string{"Allow": strings.Join(allowed, ",")}})
		return
	}
	sendFail(w, r, notFound())
}

func main() {
	log := slog.New(slog.NewJSONHandler(os.Stderr, nil))
	dbPath := os.Getenv("DB_PATH")
	if dbPath == "" {
		dbPath = "dev.db"
	}
	db, err := openDB(dbPath)
	if err != nil {
		log.Error("database", "err", err)
		os.Exit(1)
	}
	app := &App{db: db, q: store.New(db)}
	s := &server{app: app, mux: http.NewServeMux(), log: log}
	for _, rt := range routes {
		s.mux.Handle(rt.method+" "+rt.pattern, s.adapt(rt.handle(app)))
	}
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	log.Info("listening", "port", port)
	if err := http.ListenAndServe(":"+port, s); err != nil {
		log.Error("server", "err", err)
		os.Exit(1)
	}
}
