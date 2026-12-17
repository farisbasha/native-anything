// Command realworld-express-go-port is a Go port of TonyMckes/conduit-realworld-example-app (backend, Express 5 +
// Sequelize + Postgres), written for rewrite-anything's API proof: standard library net/http, pgx and sqlc, log/slog.
package main

import (
	"context"
	"errors"
	"fmt"
	"html"
	"log/slog"
	"net"
	"net/http"
	"net/url"
	"os"
	"strings"
	"unicode/utf8"

	"realworld-express-go-port/src/store"
)

type handler func(ctx context.Context, q *req) (int, any, error)

// route is one Express route: method, path pattern under its router, whether verifyToken runs first.
type route struct {
	method  string
	pattern string
	auth    bool
	h       func(a *App) handler
}

// The routers of index.js and routes/*, in registration order (Express tries them in this order).
var routes = []route{
	{"GET", "/", false, func(a *App) handler { return apiRoot }},
	{"POST", "/api/users", false, func(a *App) handler { return a.signUp }},
	{"POST", "/api/users/login", false, func(a *App) handler { return a.signIn }},
	{"GET", "/api/user", true, func(a *App) handler { return a.currentUser }},
	{"PUT", "/api/user", true, func(a *App) handler { return a.updateUser }},
	{"GET", "/api/articles", true, func(a *App) handler { return a.listArticles }},
	{"POST", "/api/articles", true, func(a *App) handler { return a.createArticle }},
	{"GET", "/api/articles/feed", true, func(a *App) handler { return a.feed }},
	{"GET", "/api/articles/:slug", true, func(a *App) handler { return a.singleArticle }},
	{"PUT", "/api/articles/:slug", true, func(a *App) handler { return a.updateArticle }},
	{"DELETE", "/api/articles/:slug", true, func(a *App) handler { return a.deleteArticle }},
	{"POST", "/api/articles/:slug/favorite", true, func(a *App) handler { return a.favoriteToggler }},
	{"DELETE", "/api/articles/:slug/favorite", true, func(a *App) handler { return a.favoriteToggler }},
	{"GET", "/api/articles/:slug/comments", true, func(a *App) handler { return a.allComments }},
	{"POST", "/api/articles/:slug/comments", true, func(a *App) handler { return a.createComment }},
	{"DELETE", "/api/articles/:slug/comments/:commentId", true, func(a *App) handler { return a.deleteComment }},
	{"GET", "/api/profiles/:username", true, func(a *App) handler { return a.getProfile }},
	{"POST", "/api/profiles/:username/follow", true, func(a *App) handler { return a.followToggler }},
	{"DELETE", "/api/profiles/:username/follow", true, func(a *App) handler { return a.followToggler }},
	{"GET", "/api/tags", false, func(a *App) handler { return a.allTags }},
}

func apiRoot(context.Context, *req) (int, any, error) {
	return http.StatusOK, J{{"status", "API is running on /api"}}, nil
}

// match is Express 5 routing: literal segments case-insensitive, `:name` one non-empty segment (decoded), one optional
// trailing slash.
func match(pattern, rawPath string) (map[string]string, bool, error) {
	if len(rawPath) > 1 {
		rawPath = strings.TrimSuffix(rawPath, "/")
	}
	ps, xs := strings.Split(pattern, "/"), strings.Split(rawPath, "/")
	if pattern == "/" {
		return nil, rawPath == "/", nil
	}
	if len(ps) != len(xs) {
		return nil, false, nil
	}
	params := map[string]string{}
	for i, p := range ps {
		if strings.HasPrefix(p, ":") {
			if xs[i] == "" {
				return nil, false, nil
			}
			continue
		}
		if !strings.EqualFold(p, xs[i]) {
			return nil, false, nil
		}
	}
	for i, p := range ps {
		if strings.HasPrefix(p, ":") {
			// decodeURIComponent: a malformed escape or bytes that are not UTF-8 fail
			v, err := url.PathUnescape(xs[i])
			if err != nil || !utf8.ValidString(v) {
				return nil, true, fmt.Errorf("Failed to decode param '%s'", xs[i])
			}
			params[p[1:]] = v
		}
	}
	return params, true, nil
}

type server struct {
	app *App
	log *slog.Logger
}

func (s *server) fail(w http.ResponseWriter, r *http.Request, err error) {
	var ae *appError
	if errors.As(err, &ae) {
		sendJSON(w, ae.status, errorBody(ae.msg))
		return
	}
	s.log.Error("request failed", "method", r.Method, "path", r.URL.Path, "err", err)
	sendJSON(w, http.StatusInternalServerError, errorBody(errorMessage(err)))
}

// headWriter drops the body of a HEAD answer (Express runs the GET route for HEAD).
type headWriter struct{ http.ResponseWriter }

func (h headWriter) Write(b []byte) (int, error) { return len(b), nil }

func (s *server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	defer func() {
		if v := recover(); v != nil {
			s.log.Error("panic", "path", r.URL.Path, "panic", v)
			sendJSON(w, http.StatusInternalServerError, errorBody(fmt.Sprint(v)))
		}
	}()
	w.Header().Set("X-Powered-By", "Express")
	// cors(): every OPTIONS request is answered here with 204
	w.Header().Set("Access-Control-Allow-Origin", "*")
	if r.Method == http.MethodOptions {
		w.Header().Set("Access-Control-Allow-Methods", "GET,HEAD,PUT,PATCH,POST,DELETE")
		w.Header().Add("Vary", "Access-Control-Request-Headers")
		if h := r.Header.Get("Access-Control-Request-Headers"); h != "" {
			w.Header().Set("Access-Control-Allow-Headers", h)
		}
		w.Header().Set("Content-Length", "0")
		w.WriteHeader(http.StatusNoContent)
		return
	}
	if r.Method == http.MethodHead {
		w = headWriter{w}
	}
	ctx := r.Context()
	body, err := readBody(r)
	if err != nil {
		s.fail(w, r, err)
		return
	}
	method := r.Method
	if method == http.MethodHead {
		method = http.MethodGet
	}
	raw := r.URL.EscapedPath()
	if t := r.Header.Get(rawTargetHeader); t != "" {
		raw, _, _ = strings.Cut(t, "?")
	}
	for _, rt := range routes {
		if rt.method != method {
			continue
		}
		params, ok, err := match(rt.pattern, raw)
		if !ok {
			continue
		}
		if err != nil {
			s.fail(w, r, err)
			return
		}
		q := &req{r: r, body: body, params: params, email: undefined}
		if rt.auth {
			if err := s.app.verifyToken(ctx, q); err != nil {
				s.fail(w, r, err)
				return
			}
		}
		status, out, err := rt.h(s.app)(ctx, q)
		if err != nil {
			s.fail(w, r, err)
			return
		}
		sendJSON(w, status, out)
		return
	}
	if method == http.MethodGet && raw != "/" {
		sendJSON(w, http.StatusNotFound, errorBody("Not found"))
		return
	}
	// finalhandler's page for any other method
	page := "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<title>Error</title>\n</head>\n<body>\n<pre>" +
		html.EscapeString("Cannot "+r.Method+" "+raw) + "</pre>\n</body>\n</html>\n"
	w.Header().Set("Content-Security-Policy", "default-src 'none'")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.WriteHeader(http.StatusNotFound)
	_, _ = w.Write([]byte(page))
}

// verifyToken is middleware/authentication.js.
func (a *App) verifyToken(ctx context.Context, q *req) error {
	header := q.r.Header.Get("Authorization")
	if header == "" {
		return nil
	}
	parts := strings.Split(header, " ")
	if len(parts) < 2 || parts[1] == "" {
		return &TypeError{"Token missing or malformed"}
	}
	payload, err := jwtVerify(parts[1])
	if err != nil {
		return err
	}
	if !truthy(payload) {
		return errors.New("Invalid Token")
	}
	email := get(payload, "email")
	u, err := a.findUser(ctx, "email", email, false)
	if err != nil {
		return err
	}
	if u == nil {
		return notFound("User")
	}
	q.user, q.token, q.email = u, parts[1], email
	return nil
}

func main() {
	log := slog.New(slog.NewJSONHandler(os.Stderr, nil))
	pool, err := openDB(context.Background())
	if err != nil {
		log.Error("database", "err", err)
		os.Exit(1)
	}
	s := &server{app: &App{db: pool, q: store.New(pool)}, log: log}
	port := envOr("PORT", "3001")
	log.Info("listening", "port", port)
	ln, err := net.Listen("tcp", ":"+port)
	if err != nil {
		log.Error("listen", "err", err)
		os.Exit(1)
	}
	if err := (&http.Server{Handler: s}).Serve(rawTargetListener{ln}); err != nil {
		log.Error("server", "err", err)
		os.Exit(1)
	}
}
