# Proof

Report: [proof-report.v0.json](../../../examples/api-flask-to-fastapi/results/proof-report.v0.json) (schema v0, check it
with `rwa report validate <file>`), board: [report.html](../../../examples/api-flask-to-fastapi/results/report.html), agent file:
`findings.json` next to them. Produced by the hosted workflow `API proof (hosted)`; the run is named in `pack.yaml`
(`proof.ci_run`).

What it covers: 518 requests (157 from the RealWorld conformance collection, 59 `flow/` requests the original accepts,
302 generated edge probes; 541 items with the database and matrix items), six logical tables compared through SQL on both
sides, an access matrix of the endpoints by one role. The original was run twice from a clean reset (noise floor 0 of
518). `Allow`, the CORS headers and every other header a client acts on are compared (#502). What it does not cover: anything the corpus does not request, load, streaming,
uploads.

A pack is `verified` only when the proof report is a pass and a CI run of this repository reproduced it. See
[the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).


Re-proven after the stricter header comparison (#502): the re-judge of that change (hosted run 50185308964)
failed this port on response headers (37 of 541 items passed); with the headers of
[mappings/headers.md](../mappings/headers.md), ledger run 50252923008 from `main` (entry `flask-to-fastapi/2026-12-18-50252923008`): 541 of 541.
