---
when: phase=plan|scaffold, mode=api
level: should
check: review
evidence: packs/spring-to-axum/proof/PORT-LOG.md
---
# Before the port

- pre-port.01 The original builds from a pinned commit (Gradle `bootJar`) and runs with its own database file or container.
- pre-port.02 You ran the original once with the whole corpus and kept `exchanges/old.jsonl`: Spring's 400, 401, 405 and 415 answers have no body, so read the status and headers, not only bodies.
- pre-port.03 You read `WebSecurityConfig` and wrote down which method and path pairs are public; every other request is 401 before routing (`routing.03`).
- pre-port.04 You copied the Flyway migration and the MyBatis mapper SQL you will send (`data.01`, `data.03`).
- pre-port.05 A JDK is on the machine, to print the values your helpers must match (`java.01`).
- pre-port.06 The pre-registration (`proof/PREREG.md`) is committed before any port file.
