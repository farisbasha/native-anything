# Proof

Report: [proof-report.v0.json](../../../examples/api-express-to-hono/results/proof-report.v0.json) (schema v0,
check it with `rwa report validate <file>`), board: [report.html](../../../examples/api-express-to-hono/results/report.html),
agent file: `findings.json` next to them. Produced by `scripts/api-proof/run.sh` on a Linux Docker host. The pack is
`verified` because a maintainer-dispatched run of the hosted workflow `API proof (hosted)` from `main`
([run 49692088669](https://github.com/farisbasha/rewrite-anything/actions/runs/49692088669), 436 of 436 items pass)
wrote a passing, attested entry to the [proof ledger](../../../docs/proof-ledger.md): check it with
`rwa ledger pull && rwa ledger show express-to-hono` and `rwa ledger verify --attest`.

What it covers: 419 requests (157 from the RealWorld conformance collection, 30 `flow/` requests the original
accepts, 232 generated edge probes; 436 items with the database and matrix items), six logical database tables
compared through SQL on both sides, an access matrix of 11 endpoints by three roles. The original was run twice from
a clean reset (noise floor 0 of 419). Result: 436 of 436 items pass, 0 findings. What it does not cover: anything the
corpus does not request (path case, streaming, uploads, load).

A pack is `verified` only when the proof report is a pass and a CI run of this repository reproduced it. See
[the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).

## Re-proven under the stricter header comparison

The re-judge of #502 (hosted run 50185308964) failed this port on response headers (39 of 436 items passed). With
the headers of [mappings/headers.md](../mappings/headers.md), ledger run 50261207963 from `main` (entry `express-to-hono/2026-12-18-50261207963`): 436 of 436.

