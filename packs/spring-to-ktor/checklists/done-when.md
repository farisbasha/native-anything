---
when: phase=prove|signoff, mode=api
level: must
check: G18
evidence: examples/api-spring-to-ktor/results/proof-report.v0.json
---
# Done when

- done-when.01 `rwa prove api` passes every item at the default thresholds on a fresh run, with no new waiver.
- done-when.02 The noise floor (a second run of the original) is measured and reported as it is.
- done-when.03 Every planted defect is caught, or its miss has a reason written before the run (`proof/DEFECTS.md`).
- done-when.04 What the proof does not cover is listed in `proof/README.md`.
- done-when.05 The report, the board and the findings are saved next to the port (`results/`).
