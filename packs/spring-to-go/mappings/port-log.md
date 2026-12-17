---
when: phase=port|fix, mode=api
level: should
check: review
evidence: https://github.com/farisbasha/rewrite-anything/actions/runs/49977087042
---
# Port log: how the Go port was made, and the rule each step became

How the port was written: translated from the NestJS port of the same original (`examples/api-spring-to-nestjs/port`,
516 of 516 against Spring) and the original's Java sources, not from the Spring sources alone. That is why the first
real run matched: the quirks were already known. Every run below is a hosted run on a GitHub ubuntu runner against the
Spring original built from its pinned commit, unless it says "local".

| Run | Result | What happened | Rule |
|---|---|---|---|
| local | 170 of 516, then 516 of 516 | Fast loop: the NestJS port as a stand-in original, the Go binary as the port, both native. The first result came from a stale stand-in process on the same SQLite file of the loop, not from the port. | log.01 |
| [49970808515](https://github.com/farisbasha/rewrite-anything/actions/runs/49970808515) | no verdict | The judge job failed while building `rwa`: a type error in a test this branch added. | log.02 |
| [49971152047](https://github.com/farisbasha/rewrite-anything/actions/runs/49971152047) | 516 of 516 | The first attempt failed while building the original (`./gradlew bootJar` exit 1, no cause in the log); the re-run of the same commit passed. | log.03 |
| [49973155707](https://github.com/farisbasha/rewrite-anything/actions/runs/49973155707) | 529 of 529 | 11 `cors/` requests and the CORS headers added to the compared headers; the CORS filter was written from `WebSecurityConfig` first. | cors.* |
| [49975180085](https://github.com/farisbasha/rewrite-anything/actions/runs/49975180085) | 555 of 568 | 24 `edge/` requests for rules the shared corpus does not reach. Three causes: a repeated `limit` (Spring takes the first value), `//` in a path (401 from the firewall), trailing text after the JSON (ignored by Jackson). | log.04 |
| [49977087042](https://github.com/farisbasha/rewrite-anything/actions/runs/49977087042) | 610 of 630 | Firewall paths added: `%2F` and `%5C` are answered by Tomcat (400, HTML), not by Spring. | routing.12 |

## log.01 Use the proven port as a stand-in original for the fast loop
- check: `rwa prove api` prints `MATCH`

When another port of the same original already passes, run it next to yours on the same corpus while you write code:
seconds per run, no Docker. It is never the proof: only a run against the original counts.
Do: stop and restart each side by the process id you started, and wait for it to exit before the next reset.
Don't: report a stand-in result as a proof result.

## log.02 Run the repository's own build before a hosted proof
- check: `npm run build` exits 0

The judge job builds `rwa` from the same commit, tests included. A type error ends the run before any request.

## log.03 Re-run a failed original build once, and say so
- check: review

A build of the original from its pinned commit can fail for reasons outside the port (dependency downloads). Re-run the
failed job once; if it fails again, read the build log before you touch the port. Write the failure down.

## log.04 Write requests for every rule you take from another port
- check: `rwa prove api` lists the request ids

A rule copied from another pack is a claim until a request shows it on the original. `spring-to-nestjs/requests.07`
said a repeated `limit` is a 400; the original answers 200 with the first value. Put such requests in your config
(`edge/` here), never in the shared corpus of another pair.
