---
when: phase=prove|signoff, mode=api
level: must
check: G18
evidence: examples/api-spring-to-nestjs/results/parity-report.v0.json
---
# Done when

- done-when.01 `rwa parity api` on a fresh container run reports verdict `pass`, with the noise floor measured (`noiseRuns` 1 or more).
- done-when.02 Every waiver in the config has a reason a reader can verify and none hides a difference between the sides.
- done-when.03 Every normalisation in the config (sorted arrays, masks) names the cause in the original that makes the raw values
  differ, and is scoped to the path that needs it.
- done-when.04 The same run reproduces in CI from the base commit (`docs/api-proofs.md`), and its URL is in `pack.yaml`.
- done-when.05 The report, the board and `findings.json` are committed next to the port.
- done-when.06 You wrote down what the corpus does not reach (GraphQL, uploads, streaming, scheduled jobs, load).
- done-when.07 The only waiver is `corpus-cascade-both-sides` (`mappings/behaviour-to-keep.md`): a request whose variable could not be captured on either side because the original fails earlier in the flow. Every other difference between the sides is fixed, not waived.
