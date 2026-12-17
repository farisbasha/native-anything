---
when: phase=plan|scaffold, mode=api
level: should
check: review
evidence: examples/api-spring-to-go/rig/rig.sh
---
# Before the port

- pre-port.01 The original builds from a pinned commit inside a container (`./gradlew bootJar -x test`) and runs with a mounted
  data directory for its database.
- pre-port.02 A request corpus exists and the original answers it; if another proof of the same original exists, import its
  requests (`examples/adapters/config-requests`) instead of copying them.
- pre-port.03 You know the base path the original serves under (the RealWorld sample serves at `/`).
- pre-port.04 You read the global behaviour: the `SecurityFilterChain` or `WebSecurityConfigurerAdapter` (public paths, CORS),
  the token filter, Jackson options, validation messages, the exception handlers, Spring Boot's error page.
- pre-port.05 The Go module has `go.mod` and `go.sum` committed, Go 1.22 or newer (method patterns in `ServeMux`).
- pre-port.06 `sqlc.yaml` points at the original's schema; `sqlc generate` runs clean and its output is committed.
- pre-port.07 The schema is the original's (the Flyway migration), run at start; a schema change waits for a second port.
- pre-port.08 The port's Dockerfile downloads modules in their own layer and builds with cache mounts, so a rebuild per seeded
  defect recompiles only the changed package.
- pre-port.09 The config has a `reset` command for each side that gives a fresh database in under a minute.
- pre-port.10 GraphQL, actuator and static files are listed as outside the proof in the proof README.
