---
when: phase=scaffold|prove, mode=api, area=global|build
level: should
check: review
evidence: examples/api-django-to-go/rig/Dockerfile.new
---
# Building and running the Go service

| id | Django | Go | Why |
|---|---|---|---|
| build.01 | psycopg2, PyJWT, Django's hasher | `pgx/v5` (pgxpool), `golang-jwt/jwt/v5`, `crypto/pbkdf2`, `net/smtp`, `golang.org/x/text/unicode/norm` (NFC, NFKD); nothing else | Each dependency is one more thing whose behaviour must match; the standard library covers the server, PBKDF2 and mail. |
| build.02 | `runserver` after `migrate` | a two-stage Dockerfile: modules first (`go.mod`, `go.sum`), `go vet` and `go build` with BuildKit cache mounts, a static binary (`CGO_ENABLED=0`) on `debian:bookworm-slim` | The seeded-defect runner rebuilds the port once per defect; `go vet` stops a broken patch before the run. |
| build.03 | `DATABASE_URL`, `SECRET_KEY`, `MAIL_*`, `WEBHOOK_URL`, `PORT` | read the same variables; `timezone=UTC` as a connection parameter | Tokens of both sides are signed alike; times come back in UTC. |

Calibrated: Go 1.26, pgx 5.13.
