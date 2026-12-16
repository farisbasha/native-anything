---
when: phase=discover
---
# Phase 1: discover

Produce `.rewrite-anything/discovery.json` (schema `discovery@0`). `rwa start` prefills it from `rwa detect --json`. Gates: G1 quotes resolve, G2 the original starts and answers, G3 original fingerprint recorded.

## discover.01 Confirm or correct every detected field
- level: must
- check: G1

Set each stack's `status` to `confirmed`, or correct the field. Give every claim an `evidence` object with a `file`, a `line` and a short `quote` copied from that line. Read the file first; quote only what you saw.
Do: `"run": {"command": "npm start", "evidence": {"file": "package.json", "line": 7, "quote": "\"start\": \"node server.js\""}}`.
Don't: write a quote from memory, copy one from a playbook (they quote other projects), or reword it. Unread fact: put it under `unknowns`.
Why: G1 finds the quote in the cited file at that line (`quote-not-found`, `quote-wrong-line`).

## discover.02 Record run, reset, seed, auth and external services
- level: must
- check: G2

Read the README, package scripts, compose files, Makefile and CI workflows. Record the command that starts the original, the command that resets its data, how users sign in, and every external service it calls (mail, payments, storage). Then run `rwa start --check`.
Do: take the reset command from a script the project already uses, such as `npm run db:reset`.
Don't: invent a reset command that the original never runs.
Why: every later proof starts both sides from this reset.

## discover.03 Write what you cannot find as an unknown
- level: must
- check: `rwa validate .rewrite-anything/discovery.json` lists every open `unknowns` entry

Add a question to `unknowns`. Set `blocks` to the phase it stops, usually `plan`.
Do: `{"question": "Is the /admin router mounted in production?", "blocks": "plan"}`.
Don't: fill a field with a plausible guess.
Why: a blocking unknown goes to the person; a guess becomes a wrong unit later.

## discover.04 Read the stack playbook first
- level: should
- check: review

Read `stacks/<id>/DISCOVER.md` for the source stack before you search. It names the files that hold routes, seeds and auth for that framework, and its traps.
