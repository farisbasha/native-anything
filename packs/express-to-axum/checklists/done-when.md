---
when: phase=prove|signoff, mode=api
level: must
check: G18
evidence: examples/api-express-to-axum/results/proof-report.v0.json
---
# Done when

- done-when.01 `rwa prove api` on a fresh container run reports verdict `pass` with the noise floor measured (`noiseRuns` 1 or more).
- done-when.02 The same run reproduces on a hosted runner from the base commit (`docs/api-proofs.md`).
- done-when.03 The seeded-defect check (`scripts/api-proof/mutants.mjs`) ran on the port and every miss has a reason.
- done-when.04 The report, the board, `findings.json` and `mutants.json` are committed next to the port.
- done-when.05 Every waiver has a reason a reader can verify and none hides a difference between the sides.
- done-when.06 You wrote down what the corpus does not reach (headers other than the compared ones, uploads, streaming, load).
