---
name: rewrite-anything-{{id}}
description: Port {{fromWithArticle}} backend to {{toTitle}} one endpoint at a time and check each response against the original. Use when asked to rewrite, migrate or port {{fromWithArticle}} service (or some of its endpoints) to {{toTitle}}.
---

# {{title}}

TODO(pack): one paragraph in the imperative. Say what you port, what checks it, and when an endpoint
is done. Copy the shape of `packs/express-to-fastify/SKILL.md`, the gold pack for backends.

## Guardrails

- Do not change the original service. It is the reference.
- An endpoint is done only when the same request returns the same response from both services.
- Keep a `MAPPING.md` next to the new service: every original file, the new file, every rule used.
- TODO(pack): add the guardrails that are specific to {{fromTitle}} and {{toTitle}} (database, auth, queues).

## Method

1. **Inventory.** TODO(pack): how to list routes, models and background jobs of {{fromWithArticle}} service.
2. **Run the original once.** TODO(pack): the exact commands, and the traps you hit.
3. **Scaffold the {{toTitle}} service.** TODO(pack): what to create first.
4. **Port one endpoint.** TODO(pack): read the original handler and everything it calls, then use `mappings/`.
5. **Compare.** TODO(pack): how to send the same request to both and diff the responses and side effects.
6. **Report.** Keep the comparison output with the port.

## Rules in this pack

Ids are short; the full id is `{{id}}/<id>`. Cite them in your mapping rows. Every file below starts with front matter
(`when`, `level`, `check`, `evidence`) and every rule has an id; see `docs/rules/STYLE.md`.
TODO(pack): keep this table in step with the files: the counts, and one row for each file you add.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (3) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (4) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (3) |
| [mappings/concepts.md](mappings/concepts.md) | port, fix | all | `routing.*` (1) |
