# Example: Laravel to Express (RealWorld), API mode

An Express (TypeScript, Knex, PostgreSQL) port of the Laravel RealWorld backend
[f1amy/laravel-realworld-example-app](https://github.com/f1amy/laravel-realworld-example-app) (MIT, commit `c14fb83`),
written by an agent following the [`laravel-to-express` pack](../../packs/laravel-to-express), and checked with
`rwa prove api`. Committed results are the hosted run [49806347284](https://github.com/farisbasha/rewrite-anything/actions/runs/49806347284)
(16 Dec 2026, GitHub Linux runner with Docker), the same run as the pack's entry in the proof ledger. An earlier local run of the
same port (451 of 455, 4 candidates) is superseded by it.

| | |
|---|---|
| requests per run | 403 (157 RealWorld Bruno collection, 11 written for side effects, 235 generated probes) |
| items passing | 455 of 455 |
| counted findings | 0 high, 0 medium, 0 low (2 requests waived, below) |
| noise floor | Laravel differs from itself on 0 of 403 requests in this run (2 runs) |
| compared | responses, 6 logical DB tables, mail and webhook sinks, access matrix with isolated write trials |
| side effects seen | 4 mails and 12 webhook calls on each side, identical |

Board: [report.html](results/laravel-vs-express/report.html). Agent file: [findings.json](results/laravel-vs-express/findings.json).

## How it got there

The first run had 2 high, 51 medium and 13 low findings. The report named each cause, the port was fixed, and it was
rerun: validation messages (a failed `required` stops the other rules for that field), the 405 wording, `timestamptz`
leaking `+00` into every date, then a tie-break for same-second ordering. The change log of decisions is
[port/MAPPING.md](port/MAPPING.md).

## Residuals, honestly

- Two requests omit `Accept: application/json`. Laravel then answers HTML or a 302; the port always answers JSON. Waived
  (`json-only`) with the reason in the config.
- Same-second ordering: `latest()` orders by a one-second column, so on ties Laravel itself can differ between runs
  (5 requests did in the earlier local run; none did in the hosted run). The port breaks ties by id.
- One corpus request depends on a slug the collection never captures (the app answers 422 to the duplicate-title
  request on both sides). It is waived as `no-duplicate-titles`, with the reason in the report.
- One corpus, one pair, JSON only. Jobs, uploads and scheduled work are not covered.

## Planted defects

[planted/](planted) holds four small patches (mail to the wrong person, webhook without slug, comment hard delete,
article delete without an owner check). [results/planted-bugs](results/planted-bugs) is the report with all four applied.

## MySQL

`laravel-mysql-vs-express.api.json` runs the same Laravel image on MySQL 8.4 against the PostgreSQL port
(`rig/rig.sh up-mysql`). Run without probes or a noise run: 214 of 220 items pass, 0 DB findings (the database diff goes through the `mysql` client). The 5 medium findings are the same-second ordering requests that the PostgreSQL run lists as noise (no noise run here to mark them), plus the two waived no-`Accept` requests. The first MySQL run found a bug in the tool: `mysql --batch` prints NULL as the word NULL, which showed up as false `bio` and `image` differences; fixed and tested. Report: [results/laravel-mysql-vs-express](results/laravel-mysql-vs-express/report.html).

## Reproduce

From the repository root, with Docker (the Laravel app and the spec collection are cloned at their pinned commits):

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-laravel-express out
```

The Laravel source is patched by `rig/rig.sh fetch` ([patch notes](laravel-patches/README.md)). The contract is in
[docs/api-proofs.md](../../docs/api-proofs.md). A full run takes about 25 minutes (one reset per write endpoint and role).
MySQL variant: `rig/rig.sh up-mysql`, then the `laravel-mysql-vs-express.api.json` config.

## Planted defects: result

With all four patches applied, the report (planted-bugs, no probes, no noise run) shows 10 high and 18 medium findings and
catches each one by a different comparator:

| planted | caught by |
|---|---|
| mail to the wrong person | sink: `effect-missing` and `effect-extra` on both follow requests (high) |
| webhook without `slug` | sink: `effect-payload` differs at `slug` (medium, 12 times) |
| comment hard delete | DB: `retention`, Laravel keeps 1 soft-deleted comment, the port 0 (medium) |
| article delete without owner check | access matrix: `door-opened`, other-user may DELETE (high), plus status findings |
