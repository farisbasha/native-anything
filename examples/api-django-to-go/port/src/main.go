// RealWorld (Conduit) backend: a Go port of c4ffein/realworld-django-ninja (Django 5.2, django-ninja, PostgreSQL),
// with the mail and webhook side effects of the proof's fixture patch. Standard library net/http for the server,
// pgx for PostgreSQL. The rules it follows are in packs/django-to-go of the rewrite-anything repository.
package main

import (
	"context"
	"log/slog"
	"net/http"
	"os"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// patterns are the original's URL patterns (config/urls.py and each app's router), each with its views.
func patterns() []*urlPattern {
	return []*urlPattern{
		route("/api/users", on("POST", register)),
		route("/api/users/login", on("POST", login)),
		route("/api/user", on("GET", currentUser), on("PUT", updateUser)),
		route("/api/profiles/{username}", on("GET", getProfile)),
		route("/api/profiles/{username}/follow", on("POST", follow), on("DELETE", unfollow)),
		route("/api/articles/{slug}/favorite", on("POST", favorite), on("DELETE", unfavorite)),
		route("/api/articles/feed", on("GET", feed)),
		route("/api/articles", on("GET", listArticles), on("POST", createArticle)),
		route("/api/articles/{slug}", on("GET", getArticle), on("DELETE", deleteArticle), on("PUT", updateArticle)),
		route("/api/tags", on("GET", listTags)),
		route("/api/articles/{slug}/comments", on("GET", listComments), on("POST", createComment)),
		route("/api/articles/{slug}/comments/{id}", on("DELETE", deleteComment)),
	}
}

// handler is the whole service: Django's middleware around URL resolution around the views (routing.01).
func handler() http.Handler {
	mux := http.NewServeMux()
	for _, p := range patterns() {
		mux.Handle(p.path, p)
	}
	return djangoMiddleware(resolver{mux})
}

func main() {
	slog.SetDefault(slog.New(slog.NewTextHandler(os.Stderr, nil)))
	url := env("DATABASE_URL", "postgres://postgres:postgres@127.0.0.1:5432/conduit")
	cfg, err := pgxpool.ParseConfig(url)
	if err != nil {
		slog.Error("DATABASE_URL", "err", err)
		os.Exit(1)
	}
	cfg.ConnConfig.RuntimeParams["timezone"] = "UTC"
	cfg.MaxConns = 20
	ctx := context.Background()
	for {
		if db, err = pgxpool.NewWithConfig(ctx, cfg); err == nil {
			if err = db.Ping(ctx); err == nil {
				break
			}
			db.Close()
		}
		slog.Info("database not ready", "err", err)
		time.Sleep(500 * time.Millisecond)
	}
	if _, err := db.Exec(ctx, schema); err != nil {
		slog.Error("create the tables", "err", err)
		os.Exit(1)
	}
	addr := ":" + env("PORT", "8000")
	slog.Info("listening", "addr", addr)
	srv := &http.Server{Addr: addr, Handler: handler(), ReadHeaderTimeout: 10 * time.Second}
	if err := srv.ListenAndServe(); err != nil {
		slog.Error("serve", "err", err)
		os.Exit(1)
	}
}
