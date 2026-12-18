// Command conduit is the RealWorld (Conduit) backend: a Go port of f1amy/laravel-realworld-example-app (Laravel 9,
// Eloquent, PostgreSQL) with the mail and webhook side effects of the proof's fixture patch. The rules it follows are
// in packs/laravel-to-go of the rewrite-anything repository.
package main

import (
	"database/sql"
	"log"
	"net/http"
	"strings"
	"time"

	_ "github.com/jackc/pgx/v5/stdlib"
)

// route is one line of `routes/api.php` under the `api` prefix. A GET route answers HEAD too.
type route struct {
	method  string
	pattern string // ServeMux pattern; `{x}` is one segment
	handle  func(*call) *reply
}

func routes() []route {
	return []route{
		{"GET", "/api/user", currentUser},
		{"PUT", "/api/user", updateUser},
		{"POST", "/api/users/login", login},
		{"POST", "/api/users", register},
		{"POST", "/api/profiles/{username}/follow", follow},
		{"DELETE", "/api/profiles/{username}/follow", unfollow},
		{"GET", "/api/profiles/{username}", getProfile},
		{"GET", "/api/articles/feed", feed},
		{"POST", "/api/articles", createArticle},
		{"PUT", "/api/articles/{slug}", updateArticle},
		{"DELETE", "/api/articles/{slug}", deleteArticle},
		{"GET", "/api/articles", listArticles},
		{"GET", "/api/articles/{slug}", getArticle},
		{"POST", "/api/articles/{slug}/comments", createComment},
		{"DELETE", "/api/articles/{slug}/comments/{id}", deleteComment},
		{"GET", "/api/articles/{slug}/comments", listComments},
		{"POST", "/api/articles/{slug}/favorite", favorite},
		{"DELETE", "/api/articles/{slug}/favorite", unfavorite},
		{"GET", "/api/tags", tags},
	}
}

// verbs is `Router::$verbs`: the order in which Laravel lists methods.
var verbs = []string{"GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"}

func matches(pattern, path string) bool {
	ps, ss := strings.Split(pattern, "/"), strings.Split(path, "/")
	if len(ps) != len(ss) {
		return false
	}
	for i, p := range ps {
		if strings.HasPrefix(p, "{") {
			if ss[i] == "" {
				return false
			}
		} else if p != ss[i] {
			return false
		}
	}
	return true
}

// methodsFor: the methods of every route whose URI matches the path, in `Router::$verbs` order.
func methodsFor(rs []route, path string) []string {
	found := map[string]bool{}
	for _, r := range rs {
		if matches(r.pattern, path) {
			found[r.method] = true
			if r.method == "GET" {
				found["HEAD"] = true
			}
		}
	}
	var out []string
	for _, v := range verbs {
		if found[v] {
			out = append(out, v)
		}
	}
	return out
}

func contains(list []string, s string) bool {
	for _, x := range list {
		if x == s {
			return true
		}
	}
	return false
}

func without(list []string, s string) []string {
	var out []string
	for _, x := range list {
		if x != s {
			out = append(out, x)
		}
	}
	return out
}

// front stands where Laravel answers before a controller (rules routing.01 to routing.05, headers.01, headers.02):
// the matcher's `rtrim($path, '/')`, the `HandleCors` preflight, `RouteCollection::getRouteForMethods` for OPTIONS
// and the 405, the 404 of an unknown route, then `HandleCors` and Symfony's `Cache-Control` on every answer.
type front struct {
	routes []route
	mux    *http.ServeMux
}

func (f *front) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	path := strings.TrimRight(r.URL.Path, "/")
	if path == "" {
		path = "/"
	}
	r.URL.Path, r.URL.RawPath = path, ""
	methods := methodsFor(f.routes, path)
	origin := r.Header.Get("Origin")
	cors := corsPath(path)

	var rep *reply
	switch {
	case r.Method == http.MethodOptions && cors && r.Header.Get("Access-Control-Request-Method") != "":
		rep = raw(204, "", nil) // a bare Symfony Response with 204 has no content type
		corsPreflight(rep.header, origin, r.Header.Get("Access-Control-Request-Method"))
		symfonyCacheControl(rep.header)
		write(w, rep)
		return
	case r.Method == http.MethodOptions && len(methods) > 0:
		rep = raw(200, "text/html; charset=UTF-8", nil)
		rep.header.Set("Allow", strings.Join(methods, ","))
	case len(methods) == 0:
		rep = httpException(404, "")
	case !contains(methods, r.Method):
		others := without(methods, r.Method)
		rep = httpException(405, "The "+r.Method+" method is not supported for this route. Supported methods: "+
			strings.Join(others, ", ")+".")
		rep.header.Set("Allow", strings.Join(others, ", "))
	default:
		rec := &recorder{}
		f.mux.ServeHTTP(rec, r)
		rep = rec.rep
		if rep == nil {
			rep = httpException(404, "")
		}
	}
	if cors {
		if r.Method == http.MethodOptions {
			vary(rep.header, "Access-Control-Request-Method")
		}
		corsActual(rep.header, origin)
	}
	symfonyCacheControl(rep.header)
	write(w, rep)
}

func write(w http.ResponseWriter, rep *reply) {
	for k, v := range rep.header {
		w.Header()[k] = v
	}
	if rep.header.Get("Content-Type") == "" {
		w.Header()["Content-Type"] = nil // never let net/http sniff one
	}
	w.WriteHeader(rep.status)
	_, _ = w.Write(rep.body)
}

// recorder takes the reply a mux handler produced.
type recorder struct {
	rep *reply
}

func (rec *recorder) Header() http.Header         { return http.Header{} }
func (rec *recorder) Write(b []byte) (int, error) { return len(b), nil }
func (rec *recorder) WriteHeader(int)             {}

var db *sql.DB

func main() {
	url := env("DATABASE_URL", "postgres://postgres:postgres@127.0.0.1:5432/conduit")
	var err error
	db, err = sql.Open("pgx", url)
	if err != nil {
		log.Fatal(err)
	}
	db.SetMaxOpenConns(10)
	for {
		if err = db.Ping(); err == nil {
			break
		}
		log.Printf("database not ready: %v", err)
		time.Sleep(500 * time.Millisecond)
	}
	if _, err := db.Exec(schema); err != nil {
		log.Fatalf("create the tables: %v", err)
	}
	rs := routes()
	mux := http.NewServeMux()
	for _, rt := range rs {
		h := rt.handle
		mux.HandleFunc(rt.method+" "+rt.pattern, func(w http.ResponseWriter, r *http.Request) {
			w.(*recorder).rep = run(r, h)
		})
	}
	port := env("PORT", "8000")
	srv := &http.Server{Addr: ":" + port, Handler: &front{routes: rs, mux: mux}, ReadHeaderTimeout: 10 * time.Second}
	log.Printf("listening on %s", port)
	log.Fatal(srv.ListenAndServe())
}

// run reads the request once, calls the handler and turns a panic into Laravel's 500.
func run(r *http.Request, h func(*call) *reply) (rep *reply) {
	defer func() {
		if p := recover(); p != nil {
			log.Printf("panic: %v", p)
			rep = httpException(500, "Server Error")
		}
	}()
	c, err := newCall(r)
	if err != nil {
		return serverError(err)
	}
	return h(c)
}
