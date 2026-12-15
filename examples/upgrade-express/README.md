# Example: Express 4.21.2 to 5.1.0 (upgrade parity)

A small "notes" service (in-memory, 7 routes) written for Express 4, run before and after an upgrade to Express 5.
`rwa upgrade` replays one corpus (24 hand-written requests plus 50 generated edge probes) on both and diffs
status, headers and bodies. Two runs, 15 Dec 2026, on a Linux box (Node 22.12):

| after | items passing | findings (high / medium / low) | noise floor |
|---|---|---|---|
| `npm install express@5.1.0`, no code change ([report](results/bump-only/report.html)) | 43 of 74 | 20 / 27 / 0 | 0 of 74 differ between two runs of Express 4 |
| the migrated service ([report](results/migrated/report.html)) | 74 of 74 | 0 / 0 / 0 | 0 of 74 |

What the bare bump broke (each one is a finding with a fix hint in `results/bump-only/findings.json`):

| Express 5 change | Symptom the report shows |
|---|---|
| `req.param(name)` removed | `GET /notes/:id/summary` and `DELETE /notes/:id` answer 500 instead of 200/404/204 |
| `req.body` is `undefined` without a parsed body (was `{}`) | `POST /notes` with no body answers 500 instead of 422 |
| `res.send(status, body)` removed | `POST /notes/:id/archive` answers 200 instead of 202 |
| default query parser is `simple` (was `extended`) | `GET /notes?filter[tag]=b` ignores the filter: wrong count and wrong notes |
| default `urlencoded` parser is `simple` (was `extended`) | form post with `tags[]=a&tags[]=c` loses the tags |

The migrated service (`after/server.js`) differs from `before/server.js` by five small edits, each commented; diff the
two files. Everything is plain files: `before/`, `after-naive/` (Express 5, same code as `before/`) and `after/`.

## Reproduce

Node 20 or newer, nothing else (no Docker). From this folder, with a built `rewrite-anything` (`npm run build` at the repo root):

```bash
for v in before after-naive after; do ./scripts/svc.sh install $v; done
node ../../dist/src/cli.js upgrade --config rewrite-anything.upgrade.bump-only.json   # exit 2, 43/74
node ../../dist/src/cli.js upgrade --config rewrite-anything.upgrade.migrated.json    # exit 0, 74/74
./scripts/svc.sh stop before; ./scripts/svc.sh stop after-naive; ./scripts/svc.sh stop after
```

Ports 18201 (before), 18202 and 18203 (after) are used; `scripts/svc.sh` starts and stops the three variants.

## Limits

One toy service, JSON only, no database and no side effects, so DB-state and sink comparators did not run. The
corpus is mine, written to touch the removed and changed APIs; it shows that the tool reports these breakages and
confirms a fix, not how many breakages a real service has. A service that fails to start after an upgrade
(for example a route path in the old syntax) ends the run with an error before any request is replayed.
