---
when: phase=scaffold|port|fix
evidence: test/fixtures/detect/axum/src/main.rs
---
# Rust (Axum and Actix Web): arriving (the port is Rust)

## setup.01 Bind to the PORT variable on all interfaces
- level: must
- check: G8

Read `std::env::var("PORT")` and bind `0.0.0.0` on it. Build with `cargo build --release` and run the binary.
Do: `PORT=3001 ./target/release/app`.
Don't: hard-code the original's port; both sides run at once.

## setup.02 Write paths in the syntax of the axum version
- level: must
- check: G8

axum 0.8 takes `/x/{id}`, 0.7 takes `/x/:id`; 0.8 panics at startup on a `:` segment. Actix takes `/x/{id}`.
Do: pin the axum version in `Cargo.toml` and write every path in its syntax.
Don't: copy 0.7 paths into a 0.8 port.

## setup.03 Shape rejections and the fallback like the original
- level: must
- check: G16

Axum: read the body yourself, set `.fallback` and `.method_not_allowed_fallback`; Axum still adds its `Allow` after
a 405 fallback, so set the original's in an outer layer (examples/api-django-to-axum/port/src/main.rs). Actix:
`JsonConfig`, `PathConfig`, `default_service`. Run extractors in the original's middleware order (auth, then body).
Do: copy status, headers and body from the original's handler or the findings of the first run.
Don't: leave the framework's plain-text rejections or its `Allow` where the original answers otherwise.

## setup.04 Reset with the original's data
- level: must
- check: G9

The `reset` command drops the port's database, runs its migrations and loads the same seed as the original.
Do: load the seed from the original's SQL as a migration or a seed file.
Don't: seed with values that change per run.

## setup.05 Name fields with serde attributes
- level: should
- check: review
`#[serde(rename_all)]` on response types, `skip_serializing_if` only where the original drops the key; untyped bodies
as `serde_json::Value` with `preserve_order`.

## setup.06 Depend on sqlx-core and one driver crate, not the sqlx facade
- level: must
- check: G8

The facade puts `sqlx-mysql` and `rsa` into `Cargo.lock` (packs/express-to-axum/mappings/build.md). Use runtime `query`.
Do: `sqlx-core` (`_rt-tokio`) plus `sqlx-postgres`, or `sqlx-sqlite` (`bundled`) when the original is SQLite.
Don't: switch the database engine of the original; keep its tables, names and DDL, created at start.

## setup.07 Build in two stages keyed on Cargo.lock
- level: should
- check: review

Copy `Cargo.toml` and `Cargo.lock`, build a stub `main`, then `src/` with `--locked`; in a proof add `"buildCache":
"Cargo.lock"` and `docker buildx build --load` (examples/api-django-to-axum/rig/Dockerfile.new).
