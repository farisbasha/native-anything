# Proof

Report: [proof-report.v0.json](../../../examples/api-spring-to-go/results/proof-report.v0.json) (schema v0, check it
with `rwa report validate <file>`), board: [report.html](../../../examples/api-spring-to-go/results/report.html), agent
file: `findings.json` next to them, seeded defects: `mutants.json`. Produced by the hosted workflows `API proof (hosted)`
and `API seeded defects (hosted)` on GitHub-hosted ubuntu runners; nothing ran on a maintainer's machine.

What it covers: the RealWorld conformance collection (157 requests, rewritten at fetch time to the original's root
path), the 67 `flow/` requests of the `spring-to-nestjs` proof (imported from its config, not copied), this pair's own
`cors/` requests, and generated edge probes; six logical database tables compared through SQL on both sides; an access
matrix by three roles; the CORS and `Vary` headers next to the default ones. The original was run twice from a clean
reset (noise floor). What it does not cover: GraphQL, decimals, anything the corpus does not request, load, streaming,
uploads.


Re-proven after the stricter header comparison (#502): the re-judge of that change (hosted run 50185308964)
failed this port on response headers (93 of 630 items passed); with the headers of
[mappings/headers.md](../mappings/headers.md), ledger run 50251457888 from `main` (entry `spring-to-go/2026-12-18-50251457888`): 630 of 630.

Status: computed from the proof ledger. A pack is `verified` only when the newest ledger entry is a pass produced by this
repository's workflow from `main`. See [the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).
