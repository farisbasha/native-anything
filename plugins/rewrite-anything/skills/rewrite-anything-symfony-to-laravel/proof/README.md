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

RESULT_PENDING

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
