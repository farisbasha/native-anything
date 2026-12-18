---
when: phase=plan|scaffold, mode=api
level: should
check: review
evidence: packs/spring-to-ktor/proof/PREREG.md
---
# Before the port

- pre-port.01 The original builds and runs on this machine.
- pre-port.02 Tests of the original pass, or the failing ones are listed.
- pre-port.03 The same seed data is available to both sides.
- pre-port.04 Read `WebSecurityConfig` and every filter before the first endpoint: list the `permitAll` matchers, the CORS configuration and the exception handlers (`mappings/original.md`).
