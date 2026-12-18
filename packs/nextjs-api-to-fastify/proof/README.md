# Proof

One sample, one run, 16 Dec 2026, Linux box (Docker, PostgreSQL 17), same corpus and rig layout as the
[Express pack](../../nextjs-api-to-express/proof/README.md):

- Original: [next-fullstack-realworld-app](https://github.com/likui628/next-fullstack-realworld-app), MIT, commit
  `896dad69e00c04946077bd4472c4a223dc7c0303`.
- Port: [examples/api-nextjs-api-to-fastify](../../../examples/api-nextjs-api-to-fastify) (Fastify 5, Node 22).
- Report: [proof-report.v0.json](proof-report.v0.json), [findings.json](findings.json), [board](report.html).
- Result: 186 of 186 items pass, no findings, noise floor 0 of 168 requests differ (hosted ledger run [49971975189](https://github.com/farisbasha/rewrite-anything/actions/runs/49971975189); the board below is from the earlier 171-item run).
- Seeded defects: not run for Fastify; see the Express pack.

Not shown by the run: the same list as the Express pack (server actions that mutate, uploads, edge runtime,
revalidation, cookie attributes, a second app). Status: see `rwa pack check` (computed from the proof ledger).

## Known difference (ledger run 50349939696, 18 Dec 2026: 19 of 199, fail)

The committed report is a copy of ledger run 50349939696 from `main` under the response-header comparison of #502. Most of
its findings are `Vary: next-router-prefetch, next-router-state-tree, next-url, rsc`: the Next.js App Router adds this to
every response, API route handlers included, because its own router asks for RSC payloads with those request headers
(issue [#638](https://github.com/farisbasha/rewrite-anything/issues/638)). Fastify serves no RSC payload, so sending that
`Vary` would copy a framework detail without its behaviour; this port does not, and the pack stays `experimental` until
the judge or the corpus treats it as the framework difference it is.

Port differences that are real and not yet fixed (they do not come from the framework): `content-type` on JSON (the port adds `charset=utf-8`, the Next.js route handlers do not), `Cache-Control:
no-store, max-age=0` that the port sends on the NextAuth csrf and session answers and the original does not, and the
415 probe of #503 on the two NextAuth POST routes (the original answers 302 without a cookie, the port 200 with one).

