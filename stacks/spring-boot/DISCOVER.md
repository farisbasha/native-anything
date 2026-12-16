---
when: phase=discover
evidence: examples/api-spring-to-nestjs
---
# Spring Boot: discover

> Quotes: copy every `quote` from the file you read in the project you are porting, and give its `file` and `line`. The examples here quote other projects' files: they show the shape, never copy them. `rwa validate` opens each cited file at that line; a quote it cannot find is an invented fact.

One `stacks[]` entry of `.rewrite-anything/discovery.json` (`discovery@0`) per Spring Boot service, from `rwa detect --json`.

## run.01 Take run from the jar the build makes, or the Dockerfile
- level: must
- check: G2

Use the `CMD` of the project's Dockerfile, else `./mvnw spring-boot:run` or `./gradlew bootRun` from the wrapper.
Do: `"run": {"command": "java -Duser.home=/tmp -jar /app.jar", "evidence": {"file": "examples/api-spring-to-nestjs/rig/Dockerfile.old", "quote": "CMD [\"java\", \"-Duser.home=/tmp\", \"-jar\", \"/app.jar\"]"}}`.
Don't: run the tests as part of `run`; add `-x test` or `-DskipTests` to the build instead.

## run.02 Read the port and the context path from application.properties or yml
- level: should
- check: review

`server.port=8081` gives `ports: [8081]` (test/fixtures/detect/spring-boot-maven/src/main/resources/application.properties).
No `server.port` means 8080. `SERVER_PORT` overrides it. Check every `application-<profile>` file the run activates.
`server.servlet.context-path=/api` puts `/api` in front of every route. Set `readyPath` to `/actuator/health` only
when `spring-boot-starter-actuator` is a dependency.

## routes.01 Join the class mapping, the method mapping and the context path
- level: must
- check: G1

Find `@RestController` and `@Controller` classes. Join the class `@RequestMapping` with each `@GetMapping`,
`@PostMapping`, `@PutMapping`, `@PatchMapping`, `@DeleteMapping`, then prefix the context path. Drop regex parts:
`{id:\\d+}` becomes `{id}`. A `@RequestMapping` with no `method` answers every method; list the ones clients use.
Do: `@RequestMapping("/articles")` on the class and `@GetMapping("/{slug}")` on the method gives `GET /articles/{slug}`.
Don't: list `/{slug}` without the class prefix, or skip the context path.

## auth.01 Read the Spring Security filter chain
- level: must
- check: G1

Find the `SecurityFilterChain` bean (or `WebSecurityConfigurerAdapter.configure` before Boot 3) and the filter that
reads the token. The `permitAll()` matchers are public; every other route gets `auth: true`.
Do: quote the `.permitAll()` line and the line that reads `Authorization` in the token filter.
Don't: mark a route public by its name; a route outside `permitAll()` needs a token even for GET.

## seed.01 Find the migrations and the seed that run at startup
- level: must
- check: G2

Look for Flyway (`src/main/resources/db/migration/V1__*.sql`), Liquibase (`db/changelog/db.changelog-master.*`),
`schema.sql` and `data.sql`, and `spring.jpa.hibernate.ddl-auto`. These run when the app starts, so the reset is a
fresh database plus a start. None: a blocking unknown.
Do: `{"question": "Flyway runs V1 at startup: may reset drop the database file and restart?", "blocks": "scaffold"}`.
Don't: invent `./gradlew flywayClean`.

Finish: `rwa validate .rewrite-anything/discovery.json` (no `error`), then `rwa start --check`.
