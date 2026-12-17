---
when: phase=prove|signoff, mode=api
level: must
check: G18
evidence: examples/api-express-to-go/results/proof-report.v0.json
---
# Done when

- done-when.01 `rwa prove api` on a fresh container run reports verdict `pass` with the noise floor measured.
- done-when.02 The only waiver is `corpus-cascade-both-sides`; nothing else is waived or normalised for the port.
- done-when.03 `node scripts/api-proof/mutants.mjs examples/api-express-to-go` gives a clean baseline and every defect as its table expects.
- done-when.04 The report, the board, `findings.json` and `mutants.json` are committed next to the port.
- done-when.05 `proof/README.md` lists what the proof does not cover.
- done-when.06 The hosted workflow reproduces the verdict from a commit on `main`.
