---
when: phase=scaffold
---
# Phase 3: scaffold

Create the empty port, the config of your mode (`rewrite-anything.config.json` or its API or flow variant), the seed or reset hook, the route hook and `.rewrite-anything/mapping.json` (schema `mapping@0`). Gates: G8, G9, G10, G5, then G6 last.

## scaffold.01 Build and start both sides before porting anything
- level: must
- check: G8

Make the port build and start with no units ported, with the original's ports, environment variables and data config.
Do: an empty port that answers its readiness path or opens its first route.
Don't: start porting units while the port does not build.
Why: build errors mixed with unit findings hide both.

## scaffold.02 Wire one reset that reaches both sides
- level: must
- check: G9

Put the reset or seed command from `discovery.json` into the config for both sides, then run `rwa seed` (app) or a fast run of your mode and check that both sides show the same records.
Do: one fixture file read by both sides' seed hooks.
Don't: seed the original by hand and the port from a script.
Why: K7; a data difference reads as a port difference.

## scaffold.03 Prove the rig on one trivial unit
- level: must
- check: G10

Pick the simplest unit (a static screen, a health endpoint) and capture it on both sides.
Do: fix the capture setup until both sides produce a capture.
Don't: move to porting with a rig that has never captured the port.
Why: a broken rig looks like a hundred failing units.

## scaffold.04 Measure the noise floor
- level: must
- check: G5

Compare the original with itself. The result sets how much variation the judge allows.
Do: run the noise command your mode card names, on the seeded original.
Don't: lock defaults you have not measured.
Why: without a floor, a flaky original looks like a failing port.

## scaffold.05 Lock the judge config last
- level: must
- check: G6

Lock it after the config, corpus, screens and states are final. From then on, adding items or tightening is logged; anything else needs `rwa judge relock --reason "..."`, which shows in the report and makes passed units stale.
Do: finish the corpus, then lock.
Don't: lock first and relock after every edit.
Why: each relock is printed in the hand-over.
Plan changed after the lock: `rwa judge relock`.
