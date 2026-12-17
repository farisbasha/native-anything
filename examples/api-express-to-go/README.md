# Example: RealWorld (Conduit), Express 5 to Go

A Go port of an Express backend, compared with the original by `rwa prove api` in this repository's CI on a
GitHub-hosted ubuntu runner.

| old | new | items passing | findings (high / medium / low) | noise floor |
|---|---|---|---|---|
| Express 5.2 + Sequelize 6 + Postgres 17 | Go 1.26: net/http, pgx 5, sqlc, log/slog + Postgres 17 | 576 of 576 (verdict `pass`) | 0 / 0 / 0 (22 waived cascades, below) | 0 of 554 requests differ between two runs of the original |

Hosted run [49989836921](https://github.com/farisbasha/rewrite-anything/actions/runs/49989836921). Report:
[results/proof-report.v0.json](results/proof-report.v0.json), board: [results/report.html](results/report.html), agent
file: `results/findings.json`.

The original is the `backend/` of [TonyMckes/conduit-realworld-example-app](https://github.com/TonyMckes/conduit-realworld-example-app)
(MIT) at the commit in `pins.env`, the original of the other express-to-* proofs. The plan was committed before the port:
[PREREG.md](../../packs/express-to-go/proof/PREREG.md). What happened on the way:
[PORT-LOG.md](../../packs/express-to-go/proof/PORT-LOG.md).

## What is compared

- 554 requests per side: 157 of the RealWorld conformance collection, the 30 `flow/` requests of
  `api-express-to-fastify` imported unchanged through [config-requests](../adapters/config-requests), 60 `edge/` and 5
  `cors/` requests of this pair, and 302 generated probes.
- Status, media type, the `www-authenticate`, `allow`, `location`, `vary` and `access-control-*` headers, the JSON body.
- Six logical tables through one SQL per table on both sides, and an access matrix by three roles.

The one waiver, `corpus-cascade-both-sides`, is the one every express-to-* proof carries: the original fails earlier in
the collection, so 22 requests use a variable neither side could capture. It never excuses a difference between the sides.

## The target, and why

`net/http` with one handler that owns the route table, because Express matches paths without case and with an optional
trailing slash, which `ServeMux` does not; Gin or chi would add their own 404 and slash rules. pgx on the same Postgres,
because the original's 500 bodies carry Postgres's own messages. sqlc for the statements with a fixed text; those whose
text depends on request values (Sequelize inlines them) are built by hand in `port/src/sqlx.go`.

## Seeded defects

Hosted run [49992415916](https://github.com/farisbasha/rewrite-anything/actions/runs/49992415916): a clean baseline, then 17 planted defects one at a time; **16 of 17 caught**, each as expected. The miss is known before the run: the comparator compares media types without parameters, so a dropped `charset=utf-8` is invisible to it; `TestSendJSONContentType` covers it. Table: [DEFECTS.md](../../packs/express-to-go/proof/DEFECTS.md).

## Reproduce

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-express-to-go out
node scripts/api-proof/mutants.mjs examples/api-express-to-go --rwa-args "--no-probes --noise-runs 0"
cd examples/api-express-to-go/port && go test ./...
```

The image downloads Go modules in their own layer and builds with BuildKit cache mounts, so rebuilds on one machine
(one per seeded defect) are short. A hosted proof job starts on a fresh machine and keeps no cache by design
(docs/threat-model.md).

## Limits

See "Not covered" in [the pack's proof notes](../../packs/express-to-go/proof/README.md). Nothing here says Go is better or
worse than Express. The port is MIT; the original's notice is `port/LICENSE-original`.
