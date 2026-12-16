---
name: rewrite-anything-laravel-to-express
description: Port a Laravel API to Express (TypeScript) one endpoint group at a time and prove it matches with rwa parity api. Use when asked to rewrite, migrate or port a Laravel backend (or some of its routes) to Express or Node.
---

# Laravel to Express

Port a Laravel HTTP API to Express. The original keeps running as the reference. After every group of
endpoints you run `rwa parity api`: the same requests go to both services and the tool diffs the responses,
the database rows, the mails and webhooks, and who may call what. An endpoint group is done when the report
shows no counted finding for it, or every remaining difference is a waiver with a written reason.

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the original, a tolerance or a waiver to get a pass (K2, K4). The one documented exception is the fixture patch in `examples/README.md` that adds a side effect to a sample that had none.

If your `rwa` has the `next` command, run `rwa next`: it names the step and prints the rules of this pack for the
unit you port. Otherwise follow the method below and read the rule files in the table.

## Method

1. **Inventory.** Read `routes/api.php` and every route group, then `app/Http/Kernel.php` (global middleware,
   the `api` group, route middleware), `app/Providers/*ServiceProvider.php`, `app/Exceptions/Handler.php`,
   `config/auth.php`. List models, relations, policies, events, listeners, mailables, jobs and scheduled work.
   Run `rwa assess` for a first size estimate.
2. **Run the original once.** Start it in Docker with its own database, a fixed `APP_KEY`, the queue driver
   set to `sync`, mail and webhook URLs read from env, and a raised rate limit. Write a `reset` command that
   gives a fresh database (`migrate:fresh`). Send a few requests with and without `Accept: application/json`:
   Laravel answers differently, and the corpus must pick one on purpose.
3. **Write the corpus and the config.** Start from an OpenAPI file or a Bruno or Postman collection, add
   requests for every side-effect branch, add a second role for the access matrix, map each logical table to
   SQL on both sides, and set `headers.Accept`. See `docs/api-mode.md`.
4. **Scaffold the Express service.** TypeScript, Express, Knex. Create config, database and migration
   (`mappings/migrations.md`), the error middleware, the body cleaning middleware, the validator and the auth
   function (`mappings/routing-and-middleware.md`, `validation.md`, `auth.md`) before the first endpoint.
5. **Port one route group.** Read the route, the FormRequest, the controller, the model, the resource and the
   policy it uses. Write the handler with the same order of checks: auth, validation, lookup, policy
   (`mappings/errors-and-resources.md`, `eloquent-to-knex.md`). Port events and mail with
   `mappings/side-effects.md`.
6. **Compare.** Run `rwa parity api --config <file>`. Read `findings.json`: `nextActions` first. Fix NEW, never
   OLD. Restart NEW and run again. Use `--no-probes --noise-runs 0` for the fast loop and the full run for the
   record.
7. **Waive on purpose.** A difference you choose to keep (for example JSON errors where Laravel redirected)
   becomes a waiver with a reason in the config and a decision in `MAPPING.md`. Never waive a finding you do not
   understand.
8. **Attack the checker.** Plant a few defects in the port (wrong mail recipient, missing authorization check,
   hard delete instead of soft delete) and confirm the report catches them. Keep that report.
9. **Report.** Commit the port, the config, `MAPPING.md` and the report. State the numbers, the residual
   differences and the limits.

See `checklists/` for the tickable lists and `mappings/README.md` for the rules and their evidence.

## Rules in this pack

Ids are short; the full id is `laravel-to-express/<id>`. Cite them in your mapping rows.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (8) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (8) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (12) |
| [mappings/auth.md](mappings/auth.md) | port, fix | auth | `auth.*` (7) |
| [mappings/eloquent-to-knex.md](mappings/eloquent-to-knex.md) | port, fix | data | `data.*` (12) |
| [mappings/errors-and-resources.md](mappings/errors-and-resources.md) | port, fix | global, errors, resources | `errors.*` (11) |
| [mappings/migrations.md](mappings/migrations.md) | scaffold, port, fix | data, schema | `schema.*` (6) |
| [mappings/routing-and-middleware.md](mappings/routing-and-middleware.md) | port, fix | global, routing | `routing.*` (10) |
| [mappings/side-effects.md](mappings/side-effects.md) | port, fix | effects, mail, jobs | `effects.*` (7) |
| [mappings/validation.md](mappings/validation.md) | port, fix | validation, forms | `validation.*` (10) |
