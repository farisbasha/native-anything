---
when: phase=plan
---
# Phase 2: plan

Produce `.rewrite-anything/plan.json` (schema `plan@0`) from `discovery.json`, the route list (`rwa routes --json` or `rwa inventory`) and the pack. Gates: G4 coverage, G7 plan approved.

## plan.01 Put every route in a unit or in out_of_scope
- level: must
- check: G4

Every route, screen, web state or endpoint in the route list appears in one unit's `covers`, or in `out_of_scope` with a reason.
Do: `{"what": "websocket /live", "reason": "no comparator; tested by hand"}`.
Don't: drop a route from the plan because it looks unused.
Why: a route nobody listed is a route nobody proves.

## plan.02 Make each unit one proof
- level: must
- check: `rwa validate .rewrite-anything/plan.json` exits 0

Give each unit an `id`, a `kind` (screen, web-state, endpoint-group, flow), a `proof` command and the `port_paths` it may change.
Do: one endpoint group that shares a handler file, such as `articles-read`.
Don't: one unit for "the whole API"; it can never pass on its own.
Why: a unit that fails must point at a small set of files.

## plan.03 Order units by dependency
- level: should
- check: review

Set `depends_on`. Put auth, shared layout and the data layer first. `rwa next` only offers a unit whose dependencies passed.

## plan.04 Tag each unit with its areas
- level: should
- check: review

Add `areas` such as `lists`, `forms`, `navigation`, `auth`, `uploads`, read from the unit's code. The areas decide which pack rules you get while porting it.

## plan.05 Declare shared paths and intended differences, then ask
- level: must
- check: G7

List files used by many units in `shared_paths`. List every planned change of behaviour in `intended_differences` with `approved: false`. Then tell the person to run `rwa approve plan`.
Do: `{"what": "500 no longer returns the stack trace", "approved": false}`.
Don't: approve the plan yourself.
Why: the plan, waivers and intended differences are the person's decisions.
