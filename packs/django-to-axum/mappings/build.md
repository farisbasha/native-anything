---
when: phase=scaffold|prove, mode=api, area=global|build
level: should
check: review
evidence: examples/api-django-to-axum/rig/Dockerfile.new
---
# Building and running the Axum service

| id | Django | Axum | Why |
|---|---|---|---|
| build.01 | psycopg2 | `sqlx-core` (feature `_rt-tokio`) and `sqlx-postgres` directly, not the `sqlx` facade | The facade records `sqlx-mysql` and `rsa` in `Cargo.lock` (express-to-axum `build.07`). |
| build.02 | `runserver` after `migrate` | a two-stage Dockerfile, the dependency layer from `Cargo.toml` and `Cargo.lock` only; `"buildCache": "Cargo.lock"` in `proof.json` | The hosted run restores that layer from the exact lock file. |
| build.03 | `DATABASE_URL`, `SECRET_KEY`, `MAIL_*`, `WEBHOOK_URL` | read the same variables; the rig passes the Django `SECRET_KEY` as `JWT_SECRET` | Tokens of the two sides are signed alike. |

Calibrated: rust 1.92, axum 0.8.9.
