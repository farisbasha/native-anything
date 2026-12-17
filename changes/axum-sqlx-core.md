---
type: fix
---
`express-to-axum`: the example port depends on `sqlx-core` and `sqlx-postgres` instead of the `sqlx` facade, so `rsa` (never built) leaves its `Cargo.lock`; new rule `build.07`.
