---
type: feature
---
The migration loop: `rwa start` (and `--check`, gates G2 and G3), `rwa next [--json]` (the one step to do now, as
`rewrite-anything/next@0`), `rwa approve plan`, `rwa judge lock` (the rig on both sides, then the judge config lock),
`rwa claim`/`release`, `rwa block --reason` and `rwa prove <unit>` (fresh captures of both sides, refuses a changed
original or judge config, records the run in the journal). Guide: docs/loop.md.
