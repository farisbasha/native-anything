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
rwa claim <unit> [--as <name>]       several agents: take a unit; a second claim by someone else exits 1 (G11)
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
4. lists port files changed outside the unit (`out-of-scope-change`; a warning, the plan can be wrong): with a claim,
   files changed since the claim outside the unit's `port_paths` and the shared paths; without one, files changed
   since the judge lock that belong to no unit and are not shared.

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

## The judge lock

`rwa judge lock` (end of scaffold) stores the parsed judge config in `.rewrite-anything/judge.lock`: thresholds,
tolerances, masks, waivers, the corpus and a digest of every corpus file, everything but the keys that start the two
sides. From then on `rwa prove` compares the config with the lock and decides by the direction of the change:

| Change | Needs |
|---|---|
| Adding a corpus source or request (API), a screen (app) or a state (web); tightening a threshold in `thresholds`, `web.pixelBudget.maxDiffPx` or `normalise.body.floatTolerance` | Nothing. `rwa prove` moves the lock and logs `judge-lock-updated` |
| Anything else: removing or editing items, loosening, any change under a mask, flat, ignore, normalise or waiver key, probe settings, another comparator | `rwa judge relock --reason "..."` |

The allowed list is short on purpose: a key rwa does not know is never assumed harmless. Every item the comparison
judges must also belong to a unit (`proof.items`, `screens` or `states` in plan.json; a generated probe belongs to the
unit of its request): `rwa judge lock` (G10) and `rwa signoff` (G19) refuse items no unit owns. A waiver that is
rejected after a pass used it makes the unit `stale`: prove it again.

Until then `rwa prove` exits 1 with `judge-config-changed` and names each change (`loosened /compare/numberTolerance`).
`rwa judge relock` is a decision like approving the plan: with approvals `human` only a person in a terminal runs it.
The relock is in the journal, on the board (`rwa status`) and in the hand-over. Either way every passed unit becomes
`stale`: it was proved against the old judge.

### A plan change after the lock

If `plan.json` changes after `rwa judge lock`, the lock is for the old plan: gate G6 reopens once the new plan is
validated and approved, and `rwa next` says `rwa judge relock --reason "<what changed in the plan>"` (`rwa judge lock`
answers `plan-changed-after-lock`; `already-locked` only when the plan is the one the lock was made for). The relock
proves the rig again for the new plan (G8, G9, G10, G5: both sides start, same seed, one unit captured, noise floor,
every judged item owned by a unit) and renews the lock. The plan approval was the person's decision, and nothing in
the judge config was loosened, so no second person step is needed (`by_person` is false on this event). If the same
change also loosened the judge config, the usual person-only relock applies. The event is `judge-relocked` with
`kind: "plan-changed"` and the plan digest; it shows on the board and in the hand-over. A passed unit stays passed
when neither its files nor the judge config changed (prove it again if the plan moved its proof items).

## Waivers

When a difference is acceptable (the port is right and the original is not, or the user wants the change), the agent
does not edit the config. It proposes a waiver for one finding of the unit's last run:

```
rwa waiver propose --unit articles-read --finding F-0031 --reason "the Date header is set by the proxy in production"
rwa waiver approve W-001     # the person (rwa waiver reject W-001 to refuse)
rwa waiver list              # every waiver, its state and who decided
```

A waiver excuses later findings on the same item with the same summary (or containing `--match <text>`). A pending
waiver does not count: the unit is `waiting`, not passed, until a person approves it. A rejected waiver excuses
nothing. Approvals `auto` are recorded as "not approved by a person". `rwa waivers audit` lists the migration's waivers
next to the config's, with who decided each.

A unit that fails and then passes with nothing changed (no port change, no judge change, no new waiver) is `flaky`,
not passed: find the nondeterminism.

## Sign-off

When every unit is passed or blocked, `rwa next` says to write `.rewrite-anything/COVERAGE.md` (if it is missing) and
run `rwa signoff`. It checks, cheapest first:

| Gate | What |
|---|---|
| G18 | every unit is passed and fresh, or blocked with a reason (an exception in the hand-over) |
| G21 | no pending waiver; every approved waiver has a real reason |
| G22 | `.rewrite-anything/COVERAGE.md`: what the proof checks, what it does not reach, how that was tested instead |
| G19 | one full re-run of every passed unit on fresh captures of both sides |
| G20 | API mode: held-out probes, edge-case requests of kinds the visible corpus does not use, chosen by a seed drawn at sign-off |

Then it writes `.rewrite-anything/handover.json` (`rewrite-anything/handover@0`) and `HANDOVER.md`: units and their
last runs, exceptions, waivers with who approved them, judge relocks, the visible score, the held-out score and the
gap between them, the coverage statement, files changed outside their unit, and the proof tier. A gap means the port
answers differently from the original on requests the agent never saw: the hand-over lists those probes.

A local sign-off is tamper-evident, not attested: everything on your machine can be changed by the agent. For the
attested tier, copy [`templates/migration/prove.yml`](../templates/migration/prove.yml) to
`.github/workflows/rwa-prove.yml`. It takes the judge config, `judge.lock`, plan.json and the original from the pull
request's base commit and the port from the pull request, so a threshold loosened in the same pull request has no
effect. CI checks this on every change to this repository (`node scripts/check-prove-template.mjs`): on a sample
migration, a pull request that breaks the port, waives every finding and relocks the judge passes `rwa prove --all`
on its own head (with approvals `auto` the agent may relock) and fails once the template's step restores the base
commit's judge; so does one that changes the original and the port the same way. The template calls
`npx rewrite-anything@latest`: it needs a published version with `rwa prove --all` for a migration (0.4.0-alpha.3 has it).

## Rules for each step

`rwa next` prints the rules for the step it names: the stack playbooks of the pair (DISCOVER and LEAVING of the
original's framework, ARRIVING of the target's), the pack and your local rules, filtered by each rule's `when` (phase,
mode, the unit's kind and areas from plan.json, features from discovery.json). Musts come first; the rest is listed by
id. What each phase means in your mode is on one page, which `rwa next` names: `rwa rules show api` (or `app`, `web`).

```
rwa rules --for-step [--json]      the same bundle on its own
rwa rules show <id>                one rule in full (K4, api.prove.03, express/run.01, express-to-fastify/query.04)
rwa rules show api|app|web         the mode page
rwa rules add --id query.01 --title "..." --text "..." --run 0012    a local rule, with the run that showed it
rwa rules export [--out file]      local rules as the first draft of a pack
rwa rules upgrade                  move the pin (below) to the rule files as they are now
rwa rules lint [paths]             check rule files (docs/rules/STYLE.md)
rwa new stack <framework-id>       scaffold stacks/<id>/ from templates/stack
```

With no pack for the pair, the step says so and the stack playbooks are the rules. A local rule is written only when
you run `rwa rules add`; each one you keep grows the draft of the pack. Approving the plan pins the rule set
(`rules-pinned`: the phase table version, the pack and a digest of the files); every run record carries that digest.
When the files change later (a new package version), `rwa next` says so and a person runs `rwa rules upgrade`.
