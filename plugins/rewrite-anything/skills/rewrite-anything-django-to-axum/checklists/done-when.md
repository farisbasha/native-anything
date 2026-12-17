---
when: phase=prove|signoff, mode=api
level: must
check: G18
evidence: examples/api-django-to-axum/results/proof-report.v0.json
---
# Done when

- done-when.01 `rwa prove api` on a fresh container run reports verdict `pass` with the noise floor measured.
- done-when.02 The side-effect sinks saw the same mails and webhook calls on both sides.
- done-when.03 The same run reproduces on a hosted runner from the base commit (`docs/api-proofs.md`).
- done-when.04 You planted defects one at a time and every miss has a reason written before the run (`proof/DEFECTS.md`).
- done-when.05 The report, the board and `findings.json` are committed next to the port.
- done-when.06 `proof/PREREG.md` "Not compared" still describes what the proof does not reach.
