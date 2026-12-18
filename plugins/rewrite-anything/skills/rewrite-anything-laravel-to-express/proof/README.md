# Proof

[proof-report.v0.json](proof-report.v0.json) is the report of the sample port (schema v0, checked with
`rwa report validate`). Board: [report.html](../../../examples/api-laravel-express/results/laravel-vs-express/report.html).

Measured in the hosted run [49806347284](https://github.com/farisbasha/rewrite-anything/actions/runs/49806347284)
(16 Dec 2026, GitHub Linux runner with Docker, tool 0.4.0-alpha.1): Laravel (f1amy, commit `c14fb83`, plus the fixture
patch) against the Express port. The committed report is a byte copy of that run's report, and the same file is the pack's
latest entry in the proof ledger (`rwa ledger pull`). 403 requests per run (157 from the RealWorld Bruno collection,
11 written for side effects, 235 generated probes), database mapped to six logical tables, mail and webhook sinks, an
anonymous and a second-user role with isolated write trials.

- 455 of 455 items pass; 0 counted findings; the verdict is `pass`. Laravel did not differ from itself between its two runs.
- Two waivers are on purpose: requests that send no `Accept` header (Laravel answers HTML or a redirect, the port JSON), and
  one request that depends on a slug the app never creates (it answers 422 to the duplicate-title request on both sides).
- An earlier local run of the same port showed 451 of 455 with four uncounted candidates. It is superseded and no longer committed.

Status comes from the proof ledger, not from this file: the latest entry is the ledger run [50272014341](https://github.com/farisbasha/rewrite-anything/actions/runs/50272014341) (`rwa ledger pull`, then `rwa pack check packs/laravel-to-express`). See
[the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).

## Re-proven under the stricter header comparison

The re-judge of #502 (hosted run 50185308964) failed this port on response headers (55 of 455 items passed). With
the headers of [mappings/headers.md](../mappings/headers.md), ledger run 50272014341 from `main` (entry `laravel-to-express/2026-12-18-50272014341`): 455 of 455.

