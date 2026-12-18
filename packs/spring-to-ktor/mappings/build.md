---
when: phase=scaffold|prove, mode=api, area=global|build
level: should
check: review
evidence: examples/api-spring-to-ktor/rig/Dockerfile.new
---
# Build and run the Ktor service

Evidence: the proof's `rig/Dockerfile.new`, `port/build.gradle.kts` and PORT-LOG entries 3 and 4.

| id | Spring | Ktor | Why |
|---|---|---|---|
| build.01 | `./gradlew bootJar`, one fat jar | the `application` plugin and `gradle installDist` in a Gradle image; copy `build/install/<name>` into a JRE image | No fat-jar plugin to configure; the start script and `lib/` hold the exact versions a probe can read. |
| build.02 | annotations bring their own imports | import Ktor 3's extension properties: `io.ktor.server.application.isHandled`, `io.ktor.server.application.call` (inside `intercept`), `io.ktor.server.request.uri` | They are extensions, not members: a missing import is `Unresolved reference 'isHandled'` (PORT-LOG entry 4). |
| build.03 | the SQLite file in the working directory | `DB_PATH` names the file in the mounted data dir; open it with the original's DDL before the server starts | The proof reads each side's file. |

Calibrated: Gradle 9.9.4, JDK 25, Kotlin 2.5.0.
