---
when: phase=port|fix, mode=api
level: should
check: review
evidence: examples/api-spring-to-nestjs/results/parity-report.v0.json
---
# Per unit

- per-unit.01 Read the controller method, the validation annotations on its parameter class, the service it calls and the mapper
  SQL behind it.
- per-unit.02 Port the method with the statements in the same order: argument resolution (path, principal, body validation) runs
  before the method body.
- per-unit.03 Copy the mapper SQL as it is, including joins and a missing `order by`.
- per-unit.04 Run `rwa parity api` and fix one cause per run.
- per-unit.05 Note every rule you used in `MAPPING.md`.
- per-unit.06 Check the database table the endpoint writes: rows equal on both sides.
- per-unit.07 Check the access matrix row of the endpoint: no door opened.
- per-unit.08 If two runs of the original differ (the noise floor lists them), find the cause before you decide how to compare.
- per-unit.09 Reproduce Spring's answers: Spring Security answers before Spring MVC, Jackson and Bean Validation have their own rules, and Spring Boot renders its own error page. An odd behaviour (a 500 for a missing list, an error JSON for a 404) is kept; a change goes under `intended_differences` (kernel K6).
