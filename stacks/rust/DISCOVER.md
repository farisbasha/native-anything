---
when: phase=discover
evidence: test/fixtures/detect/axum
---
# Rust (Axum and Actix Web): discover

> Quotes: copy every `quote` from the file you read in the project you are porting, and give its `file` and `line`. The examples here quote other projects' files: they show the shape, never copy them. `rwa validate` opens each cited file at that line; a quote it cannot find is an invented fact.

One `stacks[]` entry of `.rewrite-anything/discovery.json` (`discovery@0`) per Rust service, from `rwa detect --json`.

## run.01 Take run from the Dockerfile, and the port from the bind call
- level: must
- check: G2

Use the release binary from the Dockerfile `CMD`, else `cargo run --release`. Axum binds a `TcpListener`, Actix calls
`HttpServer::bind`. Put `PORT` in `env` when the address is read from it.
Do: quote `.bind(("127.0.0.1", 8088))` (test/fixtures/detect/actix-web/src/main.rs) and set `ports: [8088]`.
Don't: assume a `127.0.0.1` bind answers from outside its container; note it in `notes`.

## routes.01 Join Axum nest prefixes and read the path syntax of the version
- level: must
- check: G1

Read the axum version in `Cargo.toml`: 0.7 writes `/x/:id` and `/*rest`, 0.8 writes `/x/{id}` and `/{*rest}`. Follow
`.nest("/api", api)` and `.merge(other)` to every `Router`. `get(a).post(b)` on one `.route` is two routes.
Do: quote `axum = "0.7.9"` (test/fixtures/detect/axum/Cargo.toml) and write `.route("/x/:id", get(h))` as `GET /x/{id}`.
Don't: list a route of a nested router without the `.nest` prefix.

## routes.02 Join Actix scopes to macro and builder routes
- level: must
- check: G1

Find `#[get("/x/{id}")]` and the other verb macros, `.route("/x", web::get().to(h))` and `web::resource`. Follow
`.service(...)` up through every `web::scope("/api")`. Drop regex parts: `{id:\d+}` becomes `{id}`.
Do: quote `#[get("/hello")]` (test/fixtures/detect/actix-web/src/main.rs) for `GET /hello`, plus each enclosing scope.
Don't: list a handler that no `.service(...)` registers.

## auth.01 Find the extractor or layer that reads the credential
- level: must
- check: G1

Search `Authorization`, `Bearer`, `jsonwebtoken`, `from_fn`, `route_layer`, `FromRequestParts`, `FromRequest`. A route
is `auth: true` when its handler takes the auth extractor or sits under the auth layer or `.wrap(...)`.
Do: quote the handler signature that takes the auth extractor.
Don't: mark a route `auth: true` when it takes an `Option` of the user.

## seed.01 Find the migrations and the reset
- level: must
- check: G2

sqlx keeps `migrations/*.sql`, run by `sqlx migrate run` or the `sqlx::migrate` macro at startup; `sqlx database
reset -y` drops, creates and migrates. Diesel keeps `migrations/*/up.sql`; `diesel database reset` does the same.
Do: `{"question": "No seed script: which rows must exist before the first request?", "blocks": "scaffold"}`.
Don't: use a reset command whose CLI the project does not install.

Finish: `rwa validate .rewrite-anything/discovery.json` (no `error`), then `rwa start --check`.
