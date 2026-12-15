# Proof

One sample, one run, on 16 Dec 2026 on a Linux box (Docker, PostgreSQL 17):

- Original: [next-fullstack-realworld-app](https://github.com/likui628/next-fullstack-realworld-app), MIT, commit
  `896dad69e00c04946077bd4472c4a223dc7c0303` (Next.js 14.0.3, next-auth 4.24, Prisma 5.22).
- Port: [examples/nextjs-realworld-express](../../../examples/nextjs-realworld-express) (Express 4.21, Node 22).
- Report: [parity-report.v0.json](parity-report.v0.json) (schema v0, boundary `api`; check it with
  `rwa report validate`), [findings.json](findings.json), [board](report.html).
- Result: 171 of 171 items pass, no findings, noise floor 0 of 154 requests differ. 48 hand-written requests, 106
  generated probes, 7 database tables, 10 access-matrix endpoints.
- Seeded defects (plant one defect in the port, run, see if it is caught): 10 of 12 planted defects caught (baseline with no defect: 0 findings); missed: slug-suffix (not expected); session-cookie-not-httponly (expected: cookie flags are not compared)
  See [examples/nextjs-realworld-express/results/mutants.json](../../../examples/nextjs-realworld-express/results/mutants.json).

What the run does not show: server actions that mutate, uploads, edge runtime, revalidation, cookie attributes,
a second app. Read [docs/nextjs-to-express.md](../../../docs/nextjs-to-express.md).

Status: experimental until the report is reproduced in this project's CI (it needs Docker and PostgreSQL, see
`pack.yaml`).
