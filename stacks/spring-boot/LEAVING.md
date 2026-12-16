---
when: phase=plan|port|fix
evidence: packs/spring-to-nestjs/mappings/behaviour-to-keep.md
---
# Spring Boot: leaving (the original is Spring Boot)

Behaviour Spring Boot gives for free that a port drops unless you keep it. Pack rules for the pair come after these.

## keep.01 Keep Spring Boot's error body for framework errors
- level: must
- check: G16

A `@ResponseStatus` exception, an unknown route or an uncaught exception that no `@ControllerAdvice` handles is
answered by Boot's error controller with `timestamp`, `status`, `error` and `path`.
Do: return those four keys with the same status for the same requests (behaviour-to-keep.md, unknown slug row).
Don't: answer with the target framework's own error body.

## keep.02 Keep the 401 that Spring Security gives before routing
- level: must
- check: G16

The filter chain runs before the dispatcher. A protected path answers 401 before Spring looks for a route, so unknown
routes, wrong methods and bad tokens all get the same 401.
Do: check the token before the router, for every path outside `permitAll()`.
Don't: answer 404 or 405 to an anonymous caller where the original answers 401.

## keep.03 Keep the empty 400 and 415 of a body that does not bind
- level: must
- check: G16

Read the original's answers to bad JSON, a wrong root and a missing content type before porting validation. In the
spring-to-nestjs proof they were 400 and 415 with no body.
Do: port the status and the empty body for each probe (behaviour-to-keep.md, missing JSON body row).
Don't: send the target's validation message where the original sent nothing.

## keep.04 Keep Jackson's output
- level: should
- check: review

Boot's Jackson writes `null` fields unless `spring.jackson.default-property-inclusion` says otherwise, writes
`java.time` values as ISO strings, and ignores unknown properties on input. Read the `spring.jackson.*` keys and any
`@JsonInclude`, `@JsonFormat` and `@JsonProperty` before writing serializers.

## keep.05 Keep the status codes the controllers chose
- level: should
- check: review

Each `ResponseEntity.status(...)` or `@ResponseStatus` on a method is part of the contract: create may be 200 and
delete 204 with no body. Copy them, not the REST convention.

## keep.06 Keep path matching
- level: should
- check: review

Spring Framework 5 matches `/users/` to `/users`; 6 does not by default. Check the original's answer to a trailing
slash and to a differently cased path before choosing the router settings.
