---
type: fix
---
`rwa pr ready` on a fork clone uses `upstream/main` as the base when that remote exists and says how to add it when only a fork's own `origin` is there (its `main` is only as new as the last sync). The pull request workflows compare the fork's name without case; tests simulate fork pull request payloads for `scripts/pr-run.mjs`.
