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

## Known difference (ledger run 50375757200, 19 Dec 2026: 19 of 199, fail)

The committed report is a copy of ledger run 50375757200 from `main`, after #676, under the response-header comparison of #502.
Every finding left is one header: `Vary: next-router-prefetch, next-router-state-tree, next-url, rsc` on the Next.js original
(180 items, all `close`, none `fail`). Next.js 14.0.3 sets it on every App Router response before the route handler runs
(`base-server.ts`, `if (isAppPath) res.setHeader('vary', RSC_VARY_HEADER)`), whatever the request carries, and a handler can only
add to it. The answers themselves do not change with those request headers: experiment run 50368657023 sent every GET of the
corpus again with `RSC`, `Next-Router-State-Tree`, `Next-Url` and `Next-Router-Prefetch`, and the original and the port still differed in `Vary` only (details and
limits in issue [#638](https://github.com/farisbasha/rewrite-anything/issues/638)). Fastify serves no RSC payload, so sending
that `Vary` would claim variants that do not exist; this port does not, and the pack stays `experimental` until main decides
#638.

The three real port differences the first run under #502 found are fixed (#676): JSON is sent as `application/json` without a
charset (rule `routing.05`), the NextAuth answers carry no `Cache-Control` (`auth.15`), and a NextAuth POST body is read only
when its content type is JSON or a form (`auth.14`: the 415 probe of #503 now gets the original's 302 to `?csrf=true`).
