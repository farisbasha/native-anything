# The migration loop (`rwa start`, `rwa next`, `rwa prove`)

rewrite-anything runs a migration as a loop your coding agent follows. `rwa next` always says the one step to do now;
the other commands record what happened in `.rewrite-anything/journal.jsonl`, and the state is derived from that
journal ([status.md](status.md)). The phases and their gates are data: `harness/phases.yaml`.

```
rwa start [--approvals human|auto]   open a migration here; writes .rewrite-anything/detect.json
rwa next [--json] [--unit <id>]      the step to do now (rewrite-anything/next@0 with --json); changes nothing
rwa validate <file>                  check discovery.json, plan.json, mapping.json (docs/validate.md)
rwa start --check                    run the original from discovery.json, wait until it answers, stop it (G2, G3)
rwa approve plan                     a person approves plan.json as it is now (G7)
rwa judge lock                       prove the rig on both sides, then lock the judge config (G8, G9, G10, G5, G6)
rwa claim <unit> [--as <name>]       take a unit; a second claim by someone else exits 1 (G11)
rwa release <unit>                   give it back
rwa prove <unit>...|--all            prove units on fresh captures of both sides and record the run (G13-G16)
rwa block <unit> --reason "..."      the honest exit; the unit goes to the person (--undo reopens it)
rwa status [--verify]                the board
```

## What `rwa next` picks

The first phase with an open gate: discover, plan, scaffold. Then the unit loop, in this order: a unit you claimed, a
`stale` unit, a `failing` or `flaky` unit, then the next `todo` unit whose `depends_on` units have passed, in plan
order. When every unit is passed or blocked, the step is sign-off. Problems come before everything: a broken journal,
a changed original, a judge config that no longer matches the lock.

`rwa next --json` prints the same step as `rewrite-anything/next@0`: `phase`, `unit`, `action`, `inputs`,
`open_gates`, `rules`, `produce`, `check`, `if_blocked`, `recent` (the last three journal events, so a resumed agent
does not redo them) and `progress`.

## Proving a unit

In a migration, `rwa prove <unit>` (unit ids from plan.json):

1. refuses when a setup gate is open, the original changed since `rwa start --check` (`original-changed`), or the
   judge config no longer matches `judge.lock` (`judge-config-changed`);
2. runs the mode's comparison once, both sides fresh: API mode replays the corpus on freshly reset sides, app mode
   captures every screen of the unit again, web mode captures both targets of `plan.targets`;
3. writes one prove record per unit to `.rewrite-anything/proofs/<run>.json` and appends `run-recorded` with the
   record's digest and the fingerprints of the original, the judge config, the unit's port files and the shared files;
4. lists port files changed since the claim that are outside the unit's `port_paths` and the shared paths
   (`out-of-scope-change`; a warning, the plan can be wrong).

Only a PASS marks a unit passed. After 20 runs that do not pass (`attempt_budget` in phases.yaml) the unit is
`blocked`. Outside a migration, or with screen names instead of unit ids, `rwa prove` is the direct comparison as
before.

## Approvals

`rwa start --approvals human` (the default): `rwa approve plan` only works in a terminal, so an agent has to ask the
person. `--approvals auto` keeps unattended runs possible; the approval is recorded as `auto` and the board and the
hand-over say "not approved by a person".

## Adding a mode runner

`rwa prove` and `rwa judge lock` call one runner per mode (`src/commands/prove-runners.ts`): a function that takes the
units and the config and returns every item it judged, the findings and, for `judge lock`, the seed and noise-floor
facts. A new mode is one runner plus its entry in `RUNNERS`; the harness core never imports a mode.
