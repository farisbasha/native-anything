# Proof

Two proofs back this pack, both on the Symfony Demo application (symfony/demo v2.9.0, Symfony 7.4) ported to Laravel 13; what
they compare and what counts was fixed before the port in [PREREG.md](../examples/symfony-demo/PREREG.md).
`verified` needs both (`surfaces: [web, api]`), from runs dispatched on `main`.

| Proof | Folder | Workflow |
| --- | --- | --- |
| web: 27 states, phone and desktop | [examples/symfony-demo](../examples/symfony-demo) | Web proof (hosted) |
| API: 135 requests, 8 tables, mail, cookies, access matrix | [examples/api-symfony-to-laravel](../../../examples/api-symfony-to-laravel) | API proof (hosted) |

Status: experimental until a dispatched run on `main` writes the ledger.

## Result

Hosted runs on this pull request's branch (previews: they do not write the ledger; the ledger runs are dispatched on `main` after
the merge). Both judged from the branch's own commit, on GitHub's ubuntu runners.

| Proof | Run | Commit | Result |
| --- | --- | --- | --- |
| web | 50030725419 | `fc0d7906` | **54 of 54** results pass (27 states on phone and desktop): structure, replica at a pixel budget of 0 px (the original against itself: 0 px in all 54), console; verdict `pass` |
| API | 50036236305 | `c1f5a54f` | **227 of 227** items pass: 135 requests, 8 logical tables (the schema, indexes and foreign keys included), mail, cookies, the access matrix; no finding; noise floor 0 of 135; verdict `pass` |

Reports: [web/proof-report.v0.json](web/proof-report.v0.json),
[the API report](../../../examples/api-symfony-to-laravel/results/proof-report.v0.json). Earlier runs, each with what it found, are
in [PORT-LOG.md](../examples/symfony-demo/PORT-LOG.md) (entries 15 to 19). Planted defects: [DEFECTS.md](DEFECTS.md): 19 of 22
caught (web 8 of 10, locally; API 11 of 12, hosted run 50037989662); every miss is listed with its reason.
Console commands (outside the ledger, PREREG.md): `cli-check.sh`, 10 of 10 cases the same (exit code, STDOUT, STDERR without log
records, users table), run locally on the maintainer's Mac with PHP 8.3.

## Not covered

- Scrolling below the first viewport, hover, focus, animations and dark mode (web proof).
- Browsers other than the Chrome of the hosted runner image.
- A visit that comes back with only the remember-me cookie after the session ended: the cookie is set and cleared as in the
  original, but no request uses it alone (the planted defect `remember-me-unsigned` is missed for that reason).
- `app:list-users --send-to` (the e-mail report): not ported, no request or command case uses it.
- The front-end build: AssetMapper and Sass are not ported; the port serves the original's compiled assets.
- The HTTP cache and ESI behind a reverse proxy (the sidebar fragment is rendered inline, as with `php -S`).
- Performance, concurrency, the Symfony profiler and other development tools.
- Locales other than the 30 enabled ones; translations are the original's own catalogues, not re-checked word by word beyond
  the pages and requests of the proofs.
- Other databases than SQLite; other PHP and ICU versions than the shared image (PHP 8.3, Debian bookworm's ICU).

## Re-proven under the stricter header comparison

The re-judge of #502 (hosted run 50185308964) failed this port on response headers (104 of 227 items passed). With
the `Expires` rule `http.08` of [mappings/http.md](../mappings/http.md), ledger run 50285875753 from `main` (entry `symfony-to-laravel/2026-12-18-50285875753`): 227 of 227.

