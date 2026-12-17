---
when: phase=prove|signoff, mode=api
level: must
check: G18
evidence: packs/nextjs-actions-to-hono/proof/proof-report.v0.json
---
# Done when

- done-when.01 `rwa prove api` prints MATCH with zero findings that are not waived
- done-when.02 Every waiver in the report has a written reason and hides no status, body, row or file difference
- done-when.03 The noise floor is listed, and a request that differs between two runs of the original is explained
- done-when.04 The planted-defect run catches what it should, and the misses are listed with a reason
- done-when.05 Behaviour that looks wrong in the original is listed for the owner and kept
- done-when.06 The "not covered" list in the example README matches the actions you left out
