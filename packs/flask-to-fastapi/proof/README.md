# Proof

Report: [parity-report.v0.json](../../../examples/api-flask-to-fastapi/results/parity-report.v0.json) (schema v0, check it
with `rwa report validate <file>`), board: [report.html](../../../examples/api-flask-to-fastapi/results/report.html), agent file:
`findings.json` next to them. Produced by the hosted workflow `API proof (hosted)`; the run is named in `pack.yaml`
(`proof.ci_run`).

What it covers: 518 requests (157 from the RealWorld conformance collection, 59 `flow/` requests the original accepts,
302 generated edge probes; 541 items with the database and matrix items), six logical tables compared through SQL on both
sides, an access matrix of the endpoints by one role. The original was run twice from a clean reset (noise floor 0 of
518). The `Allow` header is not compared. What it does not cover: anything the corpus does not request, load, streaming,
uploads.

A pack is `verified` only when the proof report is a pass and a CI run of this repository reproduced it. See
[the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).
