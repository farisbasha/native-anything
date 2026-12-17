# Proof

One sample, one run, 17 Dec 2026, Linux box (Docker, PostgreSQL 17), same corpus and rig layout as the
[Express pack](../../nextjs-api-to-express/proof/README.md):

- Original: [next-fullstack-realworld-app](https://github.com/likui628/next-fullstack-realworld-app), MIT, commit
  `896dad69e00c04946077bd4472c4a223dc7c0303`.
- Port: [examples/api-nextjs-api-to-fastify](../../../examples/api-nextjs-api-to-fastify) (Fastify 5, Node 22).
- Report: [proof-report.v0.json](proof-report.v0.json), [findings.json](findings.json), [board](report.html).
- Result: 186 of 186 items pass, no findings, noise floor 0 of 168 requests differ (hosted run 49971975189). 50 hand-written requests, 118
  generated probes, 7 database tables, 11 access-matrix endpoints; `Set-Cookie` attribute sets are compared.
- Seeded defects (plant one defect in the port, run, see if it is caught): 12 of 12 planted defects caught (baseline with no defect: 0 findings; Linux box run before the zod 4 change, probes on, `--noise-runs 0`).
  See [examples/api-nextjs-api-to-fastify/results/mutants.json](../../../examples/api-nextjs-api-to-fastify/results/mutants.json).

Not shown by the run: the same list as the Express pack (server actions that mutate, uploads, edge runtime,
revalidation, cookie values, a second app). Status: see `rwa pack check` (computed from the proof ledger).

Showcase run: 49971975189
