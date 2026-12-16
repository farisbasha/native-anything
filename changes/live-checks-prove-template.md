---
type: docs
---
Live checks recorded: `node scripts/live-agent-check.mjs claude --next-step` (a real Claude Code session calls `next_step`) and `--guard` (the deny rule of `rwa init --guard` refuses an Edit of the original), both passing on Claude Code 2.1.348. `scripts/check-prove-template.mjs` runs the steps of `templates/migration/prove.yml` on a sample migration in CI and shows a pull request that loosens and relocks the judge passes on its own head but fails under the template.
