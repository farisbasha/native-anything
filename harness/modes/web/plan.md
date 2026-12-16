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

## web.plan.02 Promise a check per state
- level: must
- check: `rwa validate .rewrite-anything/plan.json` exits 0

Set each unit's `"proof": {"states": ["<state>"]}`. The default check is replica (`rwa web compare --pixel`). Use structure (`rwa web compare`) only for a state where pixels cannot match for a reason you can name, and list that state under `intended_differences` with the reason.
Do: replica for every state, structure for one with a third-party widget.
Don't: pick structure because replica failed once.
Why: structure tolerates a missing space and a slightly different colour.

## web.plan.03 Plan two viewports
- level: should
- check: review

Capture every state at a phone and a desktop viewport (`--device galaxy-a22-5g` and `--device desktop-1280`).

## web.plan.04 List what one viewport cannot see
- level: should
- check: review

Put scrolling below the fold, hover, focus, animations and behaviour after the first paint under `out_of_scope`, or cover them with the app's own tests.
