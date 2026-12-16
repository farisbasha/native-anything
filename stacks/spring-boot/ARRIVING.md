---
when: phase=scaffold|port|fix
evidence: examples/api-spring-to-nestjs/rig/Dockerfile.old
---
# Spring Boot: arriving (the port is Spring Boot)

## setup.01 Bind to the port the config names
- level: must
- check: G8

Write `server.port=${PORT:8080}` in `application.properties` and start the built jar.
Do: `PORT=3001 java -jar build/libs/app.jar`.
Don't: hard-code the original's port; both sides run at once.

## setup.02 Keep the original's context path
- level: must
- check: G16

Set `server.servlet.context-path` only when the original serves under a prefix, and to the same value.
Do: compare one full URL of the original with the port's before porting a second route.
Don't: add `/api` because the conventions of the target suggest it.

## setup.03 Shape errors in one ControllerAdvice
- level: must
- check: G16

Map every exception the port throws, and the unknown route, to the original's status and body in one
`@RestControllerAdvice`.
Do: copy the body shape from the original's handler or from the findings of the first run.
Don't: leave Boot's `timestamp,status,error,path` body in place when the original answers another shape.

## setup.04 Reset with the original's data
- level: must
- check: G9

Run the same schema and the same seed rows as the original, through Flyway or `data.sql`, on a fresh database.
Do: copy the original's seed SQL into `src/main/resources/db/migration/` and start on an empty database.
Don't: let `spring.jpa.hibernate.ddl-auto=create` invent a schema that differs from the original's.

## setup.05 Match the original's JSON settings
- level: should
- check: review

Set `spring.jackson.default-property-inclusion`, the date format and the property naming to what the original
returns. Boot's defaults write `null` fields and ISO dates.
