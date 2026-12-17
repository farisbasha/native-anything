---
when: phase=scaffold|prove, mode=api, area=global|build
level: should
check: review
evidence: examples/api-spring-to-axum/rig/Dockerfile.new
---
# Building and running the Axum service

| id | Spring | Axum | Why |
|---|---|---|---|
| build.01 | Gradle dependencies | `sqlx-core` (feature `_rt-tokio`) and `sqlx-sqlite` (feature `bundled`) directly, not the `sqlx` facade | The facade records `sqlx-mysql` and `rsa` in `Cargo.lock` though nothing builds them; Dependabot reads the lock (express-to-axum `build.07`). |
| build.02 | `bootJar` in a JDK image | a two-stage Dockerfile: manifest and lock first with a stub `main`, then `src/`; run from `debian:bookworm-slim` | `"buildCache": "Cargo.lock"` in `proof.json` then reuses the dependency layer. |
| build.03 | the SQLite file in the working directory, run as the host user | `WORKDIR /data`, `DB_PATH=/data/dev.db`, `PORT=8080` | The rig mounts the data dir and reads the file with `sqlq.py`. |

Calibrated: rust 1.92, axum 0.8.9.
