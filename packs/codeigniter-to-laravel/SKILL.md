---
name: rewrite-anything-codeigniter-to-laravel
description: Port a CodeIgniter 3 backend to Laravel one endpoint at a time and check each response against the original. Use when asked to rewrite, migrate or port a CodeIgniter 3 service (or some of its endpoints) to Laravel.
---

# CodeIgniter 3 to Laravel

Port a CodeIgniter 3 application to Laravel controller by controller, keeping the HTML, the status codes, the cookies and the
database the same, and prove it with `rwa prove api` and a web proof. This pack is pre-registered on one invoicing application
(CodeIgniter 3.4) and ported to Laravel 13: `keep.*` lists what the original does that a port must keep, `ci.*` and `view.*` how to
do it in Laravel, all from the port log.

## Guardrails

- Do not change the original. It is the reference, mistakes included.
- A route is done only when the same request returns the same response, cookies and rows from both sides.
- Keep a `MAPPING.md` next to the port: every original file, the new file, every rule used.
- Write the states and requests down before the port, and do not change them after it starts.
- Keep the original's database: the port reads and writes the same tables.

## Method

1. **Inventory.** List the modules (`application/modules/*/controllers`), their public methods (each is a route:
   `/index.php/<module>/<method>/<args>`), the models they load and the helpers the views call.
2. **Run the original once.** Build it from its pinned commit with configuration from environment variables only, run its setup,
   seed it through its own pages, freeze both clocks (`checklists/pre-port.md`).
3. **Check the request list.** Run it against the original on both sides; fix the list until nothing is counted.
4. **Port one route.** Read the controller and everything it calls, then use `mappings/`.
5. **Compare.** Run `rwa prove api` and the web proof; fix the port, never the original.
6. **Report.** Keep the reports and the port log with the port.

## Rules in this pack

Ids are short; the full id is `codeigniter-to-laravel/<id>`. Cite them in your mapping rows. Every file below starts with front matter
(`when`, `level`, `check`, `evidence`) and every rule has an id; see `docs/rules/STYLE.md`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (4) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (5) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (6) |
| [mappings/original-behaviour.md](mappings/original-behaviour.md) | plan, port, fix | all | `keep.*` (8) |
| [mappings/runtime.md](mappings/runtime.md) | port, fix | http | `ci.*` (9) |
| [mappings/views-to-blade.md](mappings/views-to-blade.md) | port, fix | views | `view.*` (5) |
