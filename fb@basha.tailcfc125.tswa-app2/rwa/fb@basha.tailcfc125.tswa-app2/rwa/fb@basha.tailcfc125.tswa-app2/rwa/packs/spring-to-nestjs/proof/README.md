# Proof

Report: [parity-report.v0.json](../../../examples/api-spring-to-nestjs/results/parity-report.v0.json) (schema v0,
check it with `rwa report validate <file>`), board: [report.html](../../../examples/api-spring-to-nestjs/results/report.html),
agent file: `findings.json` next to them. Produced by the hosted workflow `API proof (hosted)`; the run is named in
`pack.yaml` (`proof.ci_run`).

What it covers: the RealWorld conformance collection (157 requests, rewritten at fetch time to the
original's root path), 67 `flow/` requests the original accepts, and 271 generated edge probes; six logical database tables
compared through SQL on both sides; an access matrix by three roles. The original was run twice from a clean reset (noise
floor). What it does not cover: the original's GraphQL endpoint, anything the corpus does not request, load, streaming,
uploads.

Status: see `pack.yaml`. A pack is `verified` only when the proof report is a pass and a CI run of this repository
reproduced it. See [the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).
