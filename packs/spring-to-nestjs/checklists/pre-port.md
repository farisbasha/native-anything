---
when: phase=plan|scaffold, mode=api
level: should
check: review
evidence: examples/api-spring-to-nestjs/results/parity-report.v0.json
---
# Before the port

- pre-port.01 The original builds from a pinned commit inside a container (`./gradlew bootJar -x test`) and runs with a mounted
  data directory for its database.
- pre-port.02 A request corpus exists (the service's collection, an OpenAPI file, or requests written for it) and the original
  answers it without crashing; requests it cannot answer are listed.
- pre-port.03 You know the base path the original serves under (the RealWorld sample serves at `/`, its collection expects `/api`).
- pre-port.04 The same database file format and schema are available to the port (the Flyway migration runs on both sides), or the
  logical mapping is written for both.
- pre-port.05 You read the global behaviour of the original: security rules, token reading, Jackson options, validation messages,
  the exception handlers, the Spring Boot error page, trailing slash and case rules.
- pre-port.06 The config has a `reset` command for each side that gives a fresh database in under a minute.
- pre-port.07 You know what is out of the boundary (GraphQL, actuator, static files) and the README of the proof says so.
- pre-port.08 Configure the original from outside its sources, through environment variables such as `SPRING_DATASOURCE_URL`.
- pre-port.09 Keep the schema: run the same DDL (the Flyway migration) in the port and write the same rows. Change the schema in a second, separate port.
- pre-port.10 If the service also serves GraphQL (the RealWorld sample does, through DGS), put it under `out_of_scope` for this run and port it with its own corpus.
