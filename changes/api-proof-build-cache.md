---
type: feature
---
API proofs: a proof folder can name a lock file as `buildCache` in `proof.json`; the hosted run then caches the port's Docker build layers under its hash (restored by the untrusted build, written only by a trusted job for the dispatched commit). New workflow "API seeded defects (hosted)" runs the seeded-defect check of a proof on a hosted runner.
