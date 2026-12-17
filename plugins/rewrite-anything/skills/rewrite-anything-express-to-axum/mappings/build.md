---
when: phase=scaffold|prove, mode=api, area=global|build
level: should
check: review
evidence: examples/api-express-to-axum/rig/Dockerfile.new
---
# Building and running the Axum service

| id | Express | Axum | Why |
|---|---|---|---|
| build.01 | `npm install` then `node index.js` | a two-stage Dockerfile: copy `Cargo.toml` and `Cargo.lock`, build a stub `main`, then copy `src/` and build with `--locked`; run the binary from `debian:bookworm-slim` | The dependency layer depends on the manifest and the lock alone, so a change in `src/` rebuilds one crate. |
| build.02 | none | `"buildCache": "Cargo.lock"` in `proof.json` and `docker buildx build --load` in `rig.sh build-new` | The hosted run restores the build layers keyed on the exact lock file (docs/api-proofs.md, "A slow build"): same lock 38 s, cold 67 s; layers of an older lock were slower than cold (81 s), so there is no fallback key. |
| build.03 | `sequelize.sync()` without await, `app.listen` at once | connect (retry until the database answers), create the tables, then bind `0.0.0.0:$PORT` | The readiness probe then sees a port with its tables. |
| build.04 | V8 parses any depth of nesting | build the runtime with `thread_stack_size(64 MiB)` | A 100 kB body nests 51,200 levels; dropping that `Value` recurses and aborts the process on a 2 MiB stack (the port's unit test did, see PORT-LOG). |
| build.05 | `router.get("/:slug")` | axum 0.8 writes `{slug}` | 0.8 panics at startup on `:slug` (stacks/rust `setup.02`). |
| build.06 | the original's environment variables | read the same names (`DEV_DB_*`, `JWT_KEY`, `PORT`) | One rig starts both sides with one set of variables. |
| build.07 | `pg` in `package.json` | depend on `sqlx-core` (feature `_rt-tokio`) and `sqlx-postgres` directly, not on the `sqlx` facade | `sqlx`'s weak optional features (`sqlx-mysql?/...`) put `sqlx-mysql` and its `rsa` crate into `Cargo.lock` even with `default-features = false` and only `postgres`; nothing builds them (`cargo tree -i rsa --target all` is empty), but Dependabot reads the lock file and raised a medium alert (#78). |

Calibrated: rust 1.92, axum 0.8.9, sqlx 0.8, tokio 1.
