---
name: rewrite-anything-rails-to-express
description: Port a Rails JSON API to Express (TypeScript) one controller at a time and prove it matches with rwa prove api. Use when asked to rewrite, migrate or port a Rails backend (or some of its API routes) to Express or Node.
---

# Rails to Express

Port the JSON API of a Rails application to Express. The original keeps running as the reference. After every group of
endpoints you run `rwa prove api`: the same requests go to both services and the tool diffs the responses, the database
rows and who may call what. A controller is done when the report shows no counted finding for it, or every remaining
difference is a waiver with a written reason.

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the original, a tolerance or a waiver to get a pass (K2, K4). The documented exception is a fixture patch
that makes the original repeatable (`examples/api-rails-to-express/patches/README.md`): inline jobs and a stable sort.

If your `rwa` has the `next` command, run `rwa next`: it names the step and prints the rules of this pack for the unit
you port. Otherwise follow the method below and read the rule files in the table.

## Method

1. **Inventory.** Run `rails routes` and keep the output. Read `config/routes.rb`, `app/controllers/<api>/application_controller.rb`
   (filters, `rescue_from`, helper methods), every controller, the models with their concerns and callbacks, the jbuilder
   views, `config/initializers` (auth, CORS, rack-attack) and `config/application.rb` (time zone, queue adapter, cache
   store). List jobs, mailers and everything that writes outside the database.
2. **Run the original once.** Build it in Docker in production mode with PostgreSQL and Redis, set `domain` and the
   other site settings from the environment, and write a `reset` command that truncates, seeds and flushes Redis. Send
   a few requests by hand: success, a missing parameter, a bad token, an unknown path, a verb with no route. Rails answers
   each of those a different way.
3. **Write the corpus and the config.** Start from the controllers, one request per action and per branch (see
   `checklists/pre-port.md`). Get tokens from the token endpoint. Add a second role for the access matrix, map each
   logical table to SQL on both sides, and set `headers.Accept`. See `docs/api-mode.md`.
4. **Scaffold the Express service.** TypeScript, Express, node-postgres. Create the route table, the params builder,
   `requires!` and `optional!`, the error handlers and the current-user lookup before the first endpoint
   (`mappings/routing-and-params.md`, `validation-and-errors.md`, `auth-and-abilities.md`).
5. **Port one controller.** Read the controller, the model and its callbacks, the ability rules and the view. Write the
   handler with the same order of checks (filters, lookup, `requires!`, ability, save). Port callbacks as SQL in the
   same transaction (`mappings/activerecord-callbacks.md`) and the view key by key (`mappings/serializers-and-cache.md`).
6. **Compare.** Run `rwa prove api --config <file>`. Read `findings.json`: `nextActions` first. Fix the port, never the
   original. Restart the port and run again. Use `--no-probes --noise-runs 0` for the fast loop and the full run for the record.
7. **Waive on purpose.** A difference you choose to keep becomes a waiver with a reason in the config and a decision in
   `MAPPING.md`. Never waive a finding you do not understand.
8. **Attack the checker.** Plant defects in the port (a missing ability check, a hard delete instead of a soft delete, a
   changed time format, a rule that lets users like their own topic) and confirm the report catches them. Keep that report.
9. **Report.** Commit the port, the config, `MAPPING.md` and the report. State the numbers, the residual differences and
   what the corpus does not reach.

See `checklists/` for the tickable lists and `mappings/README.md` for the rules and their evidence.

## Rules in this pack

Ids are short; the full id is `rails-to-express/<id>`. Cite them in your mapping rows.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (8) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (8) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (11) |
| [mappings/routing-and-params.md](mappings/routing-and-params.md) | port, fix | routing | `routing.*` (10) |
| [mappings/validation-and-errors.md](mappings/validation-and-errors.md) | port, fix | validation, errors | `validation.*` (10) |
| [mappings/serializers-and-cache.md](mappings/serializers-and-cache.md) | port, fix | resources, data | `render.*` (11) |
| [mappings/auth-and-abilities.md](mappings/auth-and-abilities.md) | port, fix | auth | `auth.*` (12) |
| [mappings/activerecord-callbacks.md](mappings/activerecord-callbacks.md) | port, fix | data, effects | `data.*` (12) |
| [mappings/markdown.md](mappings/markdown.md) | port, fix | resources | `markdown.*` (6) |
