---
type: feature
---
**API proofs on hosted runners** (`.github/workflows/api-proof.yml`, `scripts/api-proof/`, `docs/api-proofs.md`): any
`examples/*/proof.json` is reproduced on a GitHub-hosted ubuntu runner with Docker. The port is built in an
unprivileged job (no token) from `port_ref`; the judge job checks out `judge_ref` only, builds the original from its
pinned commit, loads the port image and runs `rwa parity api`; the board, report, exchanges and both sides' logs are
uploaded as an artifact. A new proof folder needs no workflow edit; `scripts/api-proof/check.mjs` (tier 1) checks its
shape. This is how an API pack reaches `verified`: a green run named in `proof.ci_run`.
