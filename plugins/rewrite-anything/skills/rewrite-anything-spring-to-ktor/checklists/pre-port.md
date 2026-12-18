---
when: phase=plan|scaffold, mode=api
level: should
check: review
evidence: packs/spring-to-ktor/proof/PORT-LOG.md
---
# Before the port

- pre-port.01 The original builds from its pinned commit in Docker and answers on its port.
- pre-port.02 Tests of the original pass, or the failing ones are listed.
- pre-port.03 Each side has its own database file, created fresh on reset.
- pre-port.04 Read `WebSecurityConfig` and every filter before the first endpoint: list the `permitAll` matchers, the CORS configuration and the exception handlers (`mappings/original.md`).
- pre-port.05 Read the source of each Ktor plugin you plan to use at the version you pin, and write down where its answer differs from Spring's (PORT-LOG entry 1).
- pre-port.06 List the mapper statements that render differently in Exposed: empty `<foreach>`, empty `<set>`, `<where>`, `limit` over joins (`data.*`).
