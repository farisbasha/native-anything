---
name: rewrite-anything-backbone-to-react
description: Port a Backbone.js application (views with events hashes, Underscore templates, models and collections synced with a REST API, a hash router) to React function components and check every state, typed fields, saved edits and deletes included, against the original in the same headless Chrome. Use when asked to migrate, rewrite or port a Backbone.js application to React.
---

# rewrite-anything pack: Backbone.js to React, checked in the same browser

Same capture and compare loop as `packs/vue-to-react/SKILL.md`; this file keeps what is specific to Backbone.

Status: one application, the Notes application of *Backbone.js Testing* (MIT, REST variant), pre-registered in `proof/PREREG.md`
and ported in `examples/notes/port`. The rules were written from the Backbone 1.1.2 documentation and that application's source
before its port, then corrected by its port log. The pack's status comes from the proof ledger (`rwa ledger show backbone-to-react`),
not from this file.

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the Backbone original, a tolerance or an ignore rule to get a pass (K2, K4).

## Method

1. Inventory the views, routes and REST calls (`pre-port.01` to `pre-port.03`). A Backbone view changes the DOM by hand: name the
   state behind each change (`per-unit.02`).
2. Give the mock the server's routes and shapes (`pre-port.04`) and a `reset` when the flow writes; put writing states last.
3. Write a flow: a state per route branch and per handler, typed with real keys where the views listen to keys (`pre-port.05`).
4. Capture the original twice at a phone and a desktop size, with `--console`, and open every capture (`pre-port.07`).
5. Scaffold React with Vite. Keep the original's page markup and stylesheets unchanged (`view.01`), and the vendored libraries the
   port still needs at their versions (`pre-port.06`, `view.04`).
6. Port the views by `views-and-templates.md`, their handlers by `events.md`, the router by `router.md`, the collection by
   `models-and-sync.md`.
7. Capture the port with the same flow, compare with `--pixel` first and structure second, with noise floors.
8. Plant defects, behaviour ones included, with an unchanged control copy. Write down what is not covered.

## Rules in this pack

Ids are short; the full id is `backbone-to-react/<id>`. Cite them in your mapping rows. Every file below starts with front matter
(`when`, `level`, `check`, `evidence`) and every rule has an id; see `docs/rules/STYLE.md`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (5) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (5) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (7) |
| [mappings/views-and-templates.md](mappings/views-and-templates.md) | port, fix | all | `view.*` (11) |
| [mappings/events.md](mappings/events.md) | port, fix | all | `events.*` (10) |
| [mappings/router.md](mappings/router.md) | port, fix | all | `router.*` (8) |
| [mappings/models-and-sync.md](mappings/models-and-sync.md) | port, fix | all | `sync.*` (8) |

## What the check cannot see

A `confirm` answered with Cancel, history entries (`replace`), request bodies, hover and focus styles, and any behaviour the flow
does not script.
