---
when: phase=plan|scaffold, mode=api
level: should
check: review
evidence: packs/laravel-to-axum/proof/PORT-LOG.md
---
# Before the port

- pre-port.01 The original builds from a pinned commit with its fixture patches and runs with its own PostgreSQL, `migrate:fresh` on every start.
- pre-port.02 You have the original's recorded answers for the whole corpus and listed every distinct error answer (`routing.*`, `valid.09`).
- pre-port.03 The original runs on your machine on the PHP version of its image (Laravel 9's Carbon fails on PHP 8.3), with `composer install` for the vendor folder you read.
- pre-port.04 You logged its SQL once with `log_statement = all` (`data.03`).
- pre-port.05 You read the validator, the middleware and the guard in the vendor folder at the pinned version (`valid.*`, `auth.*`).
- pre-port.06 You know which listeners send mail or call out, and the proof captures them with sinks (`effects.*`).
- pre-port.07 `proof/PREREG.md` is committed before any port file.
