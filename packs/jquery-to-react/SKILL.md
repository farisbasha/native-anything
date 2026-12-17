---
name: rewrite-anything-jquery-to-react
description: Port a jQuery page or application (DOM handlers, AJAX, plugins such as DataTables, Bootstrap modals, date pickers) to React and check every state, typed forms, opened modals and validation messages included, against the original in the same headless Chrome. Use when asked to migrate, rewrite or port a jQuery application to React.
---

# rewrite-anything pack: jQuery to React, checked in the same browser

Same capture and compare loop as `packs/vue-to-react/SKILL.md`; this file keeps what is specific to jQuery.

Status: experimental. The first application (a multi-page jQuery job board with `$.ajax` against a REST API, MIT) is
pre-registered in `proof/PREREG.md`; the pack's status comes from the proof ledger (`rwa ledger show jquery-to-react`).

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the jQuery original, a tolerance or an ignore rule to get a pass (K2, K4).

## Method

1. List the plugins and the handlers (`pre-port.01`, `pre-port.02`). jQuery keeps state in the DOM: name where each piece goes
   (`pre-port.04`).
2. Write a flow: a state per page, plus a state for every handler a person can trigger: typed fields (with `keys`), submitted and
   rejected forms, pages reached by a click or a redirect, opened and closed panels. Use `"clock": "running"` when the page animates
   with jQuery (`fadeIn`, `slideUp`) and `reset` when the API keeps what the flow writes.
3. Capture the original twice at a phone and a desktop size, with `--console`.
4. Scaffold React with Vite. Keep the original's stylesheets, the plugins' stylesheets included, unchanged (`plugins.02`).
5. Port each plugin by `plugins.01` to `plugins.05`, then the handlers by `dom-and-events.md`, then the requests by `ajax.md`.
6. Capture the port with the same flow, compare with `--pixel` first and structure second, with noise floors.
7. Plant defects, behaviour ones included, with an unchanged control copy. Write down what is not covered.

## Rules in this pack

Ids are short; the full id is `jquery-to-react/<id>`. Cite them in your mapping rows.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (5) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (4) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (7) |
| [mappings/dom-and-events.md](mappings/dom-and-events.md) | port, fix | all | `dom.*` (20) |
| [mappings/ajax.md](mappings/ajax.md) | port, fix | all | `ajax.*` (8) |
| [mappings/plugins.md](mappings/plugins.md) | port, fix | all | `plugins.*` (5), `carousel.*` (1), `table.*` (3), `modal.*` (2), `datepicker.*` (1), `validation.*` (1) |

## What the check cannot see

A browser `alert()`, a file chooser, a download, hover and focus styles, and any behaviour the flow does not script.
