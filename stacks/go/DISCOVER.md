---
when: phase=discover
evidence: test/fixtures/detect/gin
---
# Go (Gin, Echo, Fiber and net/http): discover

> Quotes: copy every `quote` from the file you read in the project you are porting, and give its `file` and `line`. The examples here quote other projects' files: they show the shape, never copy them. `rwa validate` opens each cited file at that line; a quote it cannot find is an invented fact.

One `stacks[]` entry of `.rewrite-anything/discovery.json` (`discovery@0`) per Go service, from `rwa detect --json`.

## run.01 Take run from the Dockerfile or the Makefile, and the port from the listen call
- level: must
- check: G2

Use the built binary from the Dockerfile `CMD`, else `go run .` in the folder of `package main`. The port is in
`r.Run(":8090")` (Gin), `e.Start(":1323")` (Echo), `app.Listen(":3000")` (Fiber) or `http.ListenAndServe`.
Gin's `r.Run()` with no address reads `PORT`, else 8080. Put `PORT` in `env` when the code reads it.
Do: quote `r.Run(":8090")` (test/fixtures/detect/gin/main.go) and set `ports: [8090]`.
Don't: use `air` or another reloader as `run`; it restarts on file changes during a proof.

## routes.01 Join every group prefix to its routes
- level: must
- check: G1

Find the verb calls and follow each group variable back to its prefix: Gin `api := r.Group("/api")` then
`api.GET("/:id", h)`; Echo `g := e.Group("/api")` then `g.GET`; Fiber `api := app.Group("/api")` then `api.Get`.
Nested groups join all prefixes. Write `:id` as `{id}`; a Gin `*path` is one `{path}` sample.
Do: Gin `r.Group("/api")`, then `.Group("/articles")`, then `GET("/:slug")` gives `GET /api/articles/{slug}`.
Don't: list `/{slug}` without the group prefixes.

## routes.02 Read net/http patterns by Go version
- level: must
- check: G1

From Go 1.22, `mux.HandleFunc("GET /items/{id}", h)` names the method and `{id}` the parameter. Before 1.22, or in a
pattern without a method, the handler answers every method: read `r.Method` in its body. A pattern ending in `/`
matches the whole subtree.
Do: quote `mux.HandleFunc("GET /items/{id}"` and list `GET /items/{id}`.
Don't: list `http.HandleFunc("/items/", h)` as GET only without reading the handler.

## auth.01 Find the middleware that reads the credential
- level: must
- check: G1

Search `Authorization`, `jwt.Parse`, `GetHeader(`, `.Use(`. Routes under a group that `.Use`s the auth middleware
get `auth: true`; a middleware that only reads the user when present does not make a route protected.
Do: quote the `.Use(` line on the group and the line that reads the header in the middleware.
Don't: mark a route `auth: true` by its name.

## seed.01 Find the migrations and the reset
- level: must
- check: G2

Look in the Makefile and scripts for golang-migrate (`migrations/*.up.sql`), goose, `db.AutoMigrate(` (GORM, at
startup) and seed functions. None: a blocking unknown.
Do: `{"question": "GORM AutoMigrate runs at startup: may reset delete the SQLite file and restart?", "blocks": "scaffold"}`.
Don't: invent a `make reset` target.

Finish: `rwa validate .rewrite-anything/discovery.json` (no `error`), then `rwa start --check`.
