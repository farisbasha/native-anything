---
when: phase=prove, mode=api
---
# API mode: prove

`rwa prove <unit>` runs the API comparison (`rwa prove api`) for the unit: OLD, then NEW, then OLD again for noise, each from its reset. It writes `findings.json`, `report.html` and `exchanges/*.jsonl`.

## api.prove.01 Use the fast loop while fixing, the full run to prove
- level: must
- check: G15

While fixing, run `rwa prove api --no-probes --noise-runs 0`. Count only `rwa prove <unit>`, which runs probes and noise.
Do: fast loop for each fix, `rwa prove articles-read` at the end.
Don't: report a fast-loop result as the proof.
Why: probes and noise are part of the verdict.

## api.prove.02 Read findings.json, not the console
- level: should
- check: review

Read `nextActions` first: the top fixes in order. A finding keeps its id until fixed, so compare ids between runs.

## api.prove.03 Reset both sides before every run
- level: must
- check: G15
- evidence: examples/api-express-to-fastify/express-vs-fastify.api.json

Run the `reset` command of both OLD and NEW before each proof.
Do: `rwa prove articles-read` (it resets both sides for you).
Don't: start NEW on yesterday's database and prove against a fresh OLD.
Why: rows left over from an earlier run show up as differences the port did not cause.

## api.prove.04 Check the access matrix row of the unit
- level: must
- check: `rwa prove api` reports no `permission:` finding for the unit's endpoints

Read the matrix row of every endpoint in the unit for every role.
Do: confirm an anonymous DELETE still gets 401 from both sides.
Don't: pass a unit whose port answers 200 where the original answered 401.
Why: a rewrite that opens a door matches every body and still fails.
