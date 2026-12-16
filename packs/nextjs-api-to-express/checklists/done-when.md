---
when: phase=prove|signoff, mode=api
level: must
check: G18
evidence: packs/nextjs-api-to-express/proof/parity-report.v0.json
---
# Done when

- done-when.01 `rwa parity api` prints PARITY with zero findings, and the noise floor shows 0 differing requests
- done-when.02 Every waiver in the report has a written reason and none hides a status, body or database difference
- done-when.03 The seeded-defect run catches every defect it should, and the ones it cannot catch are listed
- done-when.04 A session cookie issued by the original is accepted by the new service, and the other way round
- done-when.05 Behaviour that looks wrong in the original is listed for the owner (kept, not fixed)
- done-when.06 `MAPPING.md` lists each original file, the new file and the rules used
- done-when.07 Every waiver has a written reason (for example "page route of the frontend, not the API"). Differences in a status code, a body or a database column are fixed, not waived.
