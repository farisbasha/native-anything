---
when: phase=plan, mode=app
---
# App mode: plan

## app.plan.01 One unit per screen state
- level: must
- check: G4

Make one unit per route and state the user can reach: a list empty and seeded, a form empty and prefilled. Set `kind: screen` and `"proof": {"screens": ["<screen>"]}`.
Do: units `today`, `habit` (route `/habit/h1`), `edit` (route `/edit/h1`).
Don't: one unit for a whole tab stack.
Why: `rwa prove` judges one screen per capture.

## app.plan.02 Port shared parts first
- level: should
- check: review

Put the theme tokens, fonts and shared components in `shared_paths`, and order screens from the one that uses the most shared parts to the least. `rwa inventory` prints a suggested order.

## app.plan.03 Use fixed ids in dynamic routes
- level: must
- check: `rwa validate .rewrite-anything/plan.json` exits 0

Write dynamic routes with the seed's fixed ids, such as `/habit/h1`.
Do: `/item/h1` with `h1` created by the seed.
Don't: `/item/[id]` or an id copied from one run.
Why: each capture opens the route directly.

## app.plan.04 Name behaviour that pixels do not prove
- level: should
- check: review

List gestures, navigation between screens and anything after the first paint under `out_of_scope`, or cover it with a flow unit checked by `rwa flows run`.
