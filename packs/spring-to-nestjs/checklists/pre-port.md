# Before the port

- The original builds from a pinned commit inside a container (`./gradlew bootJar -x test`) and runs with a mounted
  data directory for its database.
- A request corpus exists (the service's collection, an OpenAPI file, or requests written for it) and the original
  answers it without crashing; requests it cannot answer are listed.
- You know the base path the original serves under (the RealWorld sample serves at `/`, its collection expects `/api`).
- The same database file format and schema are available to the port (the Flyway migration runs on both sides), or the
  logical mapping is written for both.
- You read the global behaviour of the original: security rules, token reading, Jackson options, validation messages,
  the exception handlers, the Spring Boot error page, trailing slash and case rules.
- The config has a `reset` command for each side that gives a fresh database in under a minute.
- You know what is out of the boundary (GraphQL, actuator, static files) and the README of the proof says so.
