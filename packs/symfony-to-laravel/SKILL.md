---
name: rewrite-anything-symfony-to-laravel
description: Port a Symfony backend to Laravel one endpoint at a time and check each response against the original. Use when asked to rewrite, migrate or port a Symfony service (or some of its endpoints) to Laravel.
---

# Symfony to Laravel

Port a Symfony application to Laravel route by route, keeping the HTML, the status codes, the cookies and the database the same, and
prove it with `rwa prove api` and a web proof. This pack is pre-registered on the Symfony Demo application and its port has not
started from the Symfony Demo application: `mappings/` hold what its port needed, each row with its evidence.

## Guardrails

- Do not change the original. It is the reference, mistakes included.
- A route is done only when the same request returns the same response, cookies and rows from both sides.
- Keep a `MAPPING.md` next to the port: every original file, the new file, every rule used.
- Write the states and requests down before the port, and do not change them after it starts.

## Method

1. **Inventory.** List the routes (`php bin/console debug:router`), entities, forms, voters, event subscribers and console commands.
2. **Run the original once.** Build it from its pinned commit with configuration from environment variables only.
3. **Check the request list.** Run it against the original on both sides; fix the list until nothing is counted.
4. **Port one route.** Read the controller and everything it calls, then use `mappings/`.
5. **Compare.** Run `rwa prove api` and the web proof; fix the port, never the original.
6. **Report.** Keep the reports and the port log with the port.

## Rules in this pack

Ids are short; the full id is `symfony-to-laravel/<id>`. Cite them in your mapping rows. Every file below starts with front matter
(`when`, `level`, `check`, `evidence`) and every rule has an id; see `docs/rules/STYLE.md`.
| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (3) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (5) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (7) |
| [mappings/original-behaviour.md](mappings/original-behaviour.md) | plan, port, fix | all | `keep.*` (6) |
| [mappings/twig-to-blade.md](mappings/twig-to-blade.md) | port, fix | templates | `twig.*` (11) |
| [mappings/routing.md](mappings/routing.md) | port, fix | routing | `routing.*` (9) |
| [mappings/http.md](mappings/http.md) | port, fix | http | `http.*` (7) |
| [mappings/security.md](mappings/security.md) | port, fix | auth | `security.*` (12) |
| [mappings/forms-and-validation.md](mappings/forms-and-validation.md) | port, fix | forms | `forms.*` (11) |
| [mappings/doctrine-to-eloquent.md](mappings/doctrine-to-eloquent.md) | port, fix | data | `orm.*` (8) |
| [mappings/i18n-events-console.md](mappings/i18n-events-console.md) | port, fix | i18n | `i18n.*`, `events.*`, `console.*` (8) |
