---
type: feature
---
Web proofs reach the proof ledger. `rwa web report` folds the structural and the pixel result of a web-to-web pair into one parity report v0 (one result per state and viewport, a state passes only when both comparators pass it; new optional `comparators` list in the schema). "Web proof (hosted)" is split like the API proof: the port builds in a job with no token, runs in Chrome in a second job with no token, and the judge job from the judge commit judges the captures as data and writes `parity-report.v0.json` and `proof-meta.json`; `prove-publish.yml` takes its runs, so a dispatched web proof writes an attested ledger entry. A web proof is a folder with a `web-proof.json` (`rwa new web-proof`, `scripts/web-proof/check.mjs`, docs/web-proofs.md).
