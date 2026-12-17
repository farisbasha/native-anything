---
when: phase=prove|signoff, mode=api
level: must
check: G18
evidence: examples/api-rails-to-express/README.md
---
# Done when

- done-when.01 `rwa prove api` exits 0, or every counted finding left is a waiver with a reason.
- done-when.02 The noise floor is written in the report and every request that differs between two runs of the original is named.
- done-when.03 The report lists the logical database tables that were compared.
- done-when.04 The access matrix includes the write methods (`matrix.isolatedWrites: true`).
- done-when.05 A planted defect in each area (response, database state, access) is caught by the report.
- done-when.06 `rwa report validate` accepts the proof report and the report is committed next to the port.
- done-when.07 `MAPPING.md` lists every original file, every decision and what the replay does not cover.
- done-when.08 The hand-over says what the corpus does not reach: jobs that need a worker, uploads, mail, markdown features, format suffixes.
