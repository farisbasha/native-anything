---
name: rwa-loop
description: Port a screen or an endpoint, run rewrite-anything parity, read the findings, fix, and repeat until PASS. Use when asked to rewrite, migrate or port an app or backend (React Native / Expo to SwiftUI or Compose, web to Expo, one backend to another) or to check that a port still behaves like the original.
---

# rwa-loop: port, prove, fix, repeat

rewrite-anything (`rwa`) measures whether a rewrite behaves like the original. You write the port; a script
decides PASS or FAIL. Use the MCP tools `detect`, `playbook`, `plan`, `init_auto`, `assess`, `inventory`, `parity_app`,
`parity_api`, `report_summary`, `pack_list`, `pack_show`, `waivers_audit` when the `rewrite-anything` MCP server is
connected, otherwise the CLI (`npx rewrite-anything <command>`): same results.

## Start: detect, confirm, init

1. `detect` the repository (CLI `rwa detect`): stacks with language, framework, kind, commands, ports, database, auth
   and the file evidence for each guess. Monorepos list every app and service with its folder. It is a fast hint.
2. Read `playbook <frameworkId>` (DISCOVER; CLI: `stacks/<id>/DISCOVER.md`), then write
   `.rewrite-anything/discovery.json`: run, reset, seed, auth and every route with a sample, each with a file and a
   short quote. Run `rwa validate` on it until no error is left.
3. Tell the user what was found and **confirm the stack and the target**. Do not guess past a low confidence.
4. `plan` with `to`: the pack, its status, the mode (app, api, web) and the exact next commands.
5. `init_auto` with `fromDiscovery` (CLI `rwa init --auto --from-discovery .rewrite-anything/discovery.json --to <target>`): writes `rewrite-anything.config.json`. Fill every item of
   its to-do list (the port's start command, natural keys, seed) before the first parity run.
6. The generated `reset` command erases the database the original's settings point at: confirm with the user that
   it is a disposable copy before running `parity_api`.

## Before the first port

1. `assess` the project folder: framework, size, risky native modules, effort, packs.
2. `pack_list`, then `pack_show` with the pair's id (for example `expo-to-swiftui`). Read its SKILL.md, mappings and
   checklists before writing code. Experimental packs live in the repo (`packs/<id>`), not in the npm package.
3. App mode: run `rwa doctor` and fix every FAIL. `inventory` lists routes, native modules and a port order.
4. API mode: write the corpus/config once (see docs/api-mode.md), start OLD and NEW, run `parity_api` with `plan: true`.

## The loop

Repeat for ONE screen (or one group of endpoints) at a time:

1. **Port** it, following the pack's mapping rules. Keep `MAPPING.md` current.
2. **Run parity**: `parity_app` with `screens: ["<name>"]`, or `parity_api`. Long runs send progress; you may cancel.
3. **Read the findings**: `report_summary` returns what is still wrong, highest severity first, each with a fix hint.
   A finding keeps the same id until it is fixed; cascades vanish when the request they depend on is fixed.
4. **Fix the first finding** in the NEW code. Go back to 2.
5. **Stop when the status is PASS.** Run `waivers_audit`; every waiver, mask and offset must be justified.
   Then take the next screen.

## Never

- Edit the original app or the OLD backend. They are the reference.
- Edit thresholds, masks, flats, waivers or tolerances to get a PASS.
- Declare something done without a PASS from the tool. "Looks the same" is not a result.
- Compare different data: seed both sides the same way.

When a screen cannot reach PASS after honest attempts, leave it as `close` or `fail`, note the cause in `MAPPING.md`,
and report it to the user with the finding ids.
