---
when: phase=plan, mode=web
---
# Web mode: plan

## web.plan.01 One unit per state in the flow file
- level: must
- check: G4

Make one unit per route plus each state that needs input: signed in, an empty list, a filtered feed. Each becomes a `states` entry in the flow file. Set `kind: web-state`.
Do: `{ "name": "login", "start": "/#/login" }` for a hash route.
Don't: one state that clicks through five pages.
Why: every state starts from a fresh page load, so states do not depend on each other.

## web.plan.02 Plan the replica check for every state
- level: should
- check: review

Set each unit's `"proof": {"states": ["<state>"]}`. `rwa prove` judges a web state with replica (`rwa web compare --pixel`) by default. When a state cannot match pixel for pixel for a reason you can name, write the reason in the unit's `title` now and propose a waiver for it in phase 6 (`rwa waiver propose`). A person decides.
Do: replica for every state; a named reason for the one with a third-party widget.
Don't: plan structure (`rwa web compare`) for a state because replica failed once.
Why: structure tolerates a missing space and a slightly different colour.

## web.plan.03 Plan two viewports
- level: should
- check: review

Capture every state at a phone and a desktop viewport (`--device galaxy-a22-5g` and `--device desktop-1280`).

## web.plan.04 List what one viewport cannot see
- level: should
- check: review

Put scrolling below the fold, hover, focus, animations and behaviour after the first paint under `out_of_scope`, or cover them with the app's own tests.
