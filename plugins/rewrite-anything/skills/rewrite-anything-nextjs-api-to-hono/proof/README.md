# Proof

One sample, one run, 16 Dec 2026, Linux box (Docker, PostgreSQL 17), same corpus and rig as the
[Express pack](../../nextjs-api-to-express/proof/README.md):

- Original: [next-fullstack-realworld-app](https://github.com/likui628/next-fullstack-realworld-app), MIT, commit
  `896dad69e00c04946077bd4472c4a223dc7c0303`.
- Port: [examples/nextjs-realworld-hono](../../../examples/nextjs-realworld-hono) (Hono 4.6, Node 22).
- Report: [parity-report.v0.json](parity-report.v0.json), [findings.json](findings.json), [board](report.html).
- Result: 171 of 171 items pass, no findings, noise floor 0 of 154 requests differ.
- Seeded defects: not run for Hono; see the Express pack.

Not shown by the run: the same list as the Express pack (server actions that mutate, uploads, edge runtime,
revalidation, cookie attributes, a second app). Status: experimental until reproduced in this project's CI.
