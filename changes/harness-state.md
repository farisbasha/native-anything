---
type: feature
---
`rwa status [--verify]`: the state of a migration, derived from a hash-chained journal (`.rewrite-anything/journal.jsonl`)
and fingerprints of the original, the judge config and the port. Units turn `stale` when a shared or unit file, the
original or the judge config changes, `flaky` when a PASS follows a FAIL with no change, `blocked` after 20 attempts.
A hand-edited `state.json` is rebuilt; a removed or edited journal line is reported as `journal-broken`. The phase
table is `harness/phases.yaml`. Guide: docs/status.md.
