---
when: phase=prove|signoff, mode=api
level: must
check: G18
evidence: examples/api-express-to-nestjs/results/proof-report.v0.json
---
# Done when

- done-when.01 `rwa prove api` on a fresh container run reports verdict `pass`, with the noise floor measured (`noiseRuns` 1 or more).
- done-when.02 Every waiver in the config has a reason a reader can verify and none hides a difference between the sides.
- done-when.03 The report, the board and `findings.json` are committed next to the port.
- done-when.04 You wrote down what the corpus does not reach (validation pipes, uploads, streaming, background jobs, load).
- done-when.05 The proof reproduces in CI from the base commit (`docs/api-proofs.md`); a maintainer starts that run, not you.
