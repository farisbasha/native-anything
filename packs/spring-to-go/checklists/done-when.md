---
when: phase=prove|signoff, mode=api
level: must
check: G18
evidence: examples/api-spring-to-go/results/proof-report.v0.json
---
# Done when

- done-when.01 `rwa prove api` on a fresh container run reports verdict `pass`, with the noise floor measured (`noiseRuns` 1 or more).
- done-when.02 The same run reproduces in this repository's hosted workflow from a commit on `main`, and its run is in the ledger.
- done-when.03 The only waiver is `corpus-cascade-both-sides`; every other difference is fixed, not waived.
- done-when.04 Every normalisation (sorted arrays) names the cause in the original and is scoped to its path.
- done-when.05 `node scripts/api-proof/mutants.mjs examples/api-spring-to-go` reports each seeded defect as its table expects.
- done-when.06 The report, the board, `findings.json` and `mutants.json` are committed next to the port.
- done-when.07 The proof README lists what the corpus does not reach (GraphQL, uploads, streaming, scheduled jobs, load).
