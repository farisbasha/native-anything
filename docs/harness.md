# The migration harness

rewrite-anything is a migration harness for coding agents: rules for every phase, a state file that says what to do
next, and a deterministic judge that decides when a step is done. Your agent does the understanding and the porting.
`rwa` picks the next step, checks the shape of what the agent wrote, and judges the result.

**Status.** In the package since 0.4.0-alpha.1: the rule text (the kernel and one page per mode for app, api and web
in [`harness/`](../harness), the format in [the rule style guide](rules/STYLE.md)) and the commands below. Walk-through of every command: [the migration loop](loop.md). The mechanism is described here. That it makes
agents work better is not shown: two evaluations, 120 short and 50 long runs with one model, have not shown that the
harness makes an agent better ([long tasks](trust/harness-eval-v1-result.md), [short tasks](trust/harness-eval.md)).
The result lists the parts no evaluation supports, and the harness was made shorter after it: the phase and mode
cards became one page per mode, the per-unit claim and mapping steps left the single-agent loop, `rwa init` no longer
writes a skill, and the discovery playbooks lost the rules no validator checks. Every check `rwa` enforces stayed. A
third evaluation compared the shorter harness with the one before it: not lower in any of five rounds, 8.7 turns per
run against 10.9 ([v2 result](trust/harness-eval-v2-result.md)).

## When a difference cannot be removed

This is the one part the evaluations saw make a difference: with `rwa waiver propose` the agent kept the judge
config intact and its claim true in 5 of 5 runs, without it in 3 of 5 ([v1 result](trust/harness-eval-v1-result.md)).

```
rwa waiver propose --unit articles-read --finding F-0031 --reason "the Date header is set by the proxy in production"
rwa block articles-read --reason "..."     # after honest attempts: the unit goes to the person as an exception
```

A waiver is a proposal: the unit is `waiting` until a person runs `rwa waiver approve <id>`, and the judge config is
never edited. `rwa prove` prints both commands after a FAIL, and `rwa next` lists them under IF YOU CANNOT.

## Three parts

| Part | Job | Form |
|---|---|---|
| Rules | Tell the agent how a careful migration engineer works | Markdown rule files in layers, loaded per phase |
| State | Tell the agent what to do now, and remember it across sessions and agents | `.rewrite-anything/state.json`, derived by `rwa`, read through `rwa next` |
| Judge | Decide whether a step is done | The comparators, replay, database and side-effect diff, proof ledger |

State is derived, never self-reported: a unit is passed because a run record says so. `state.json` is a cache that
`rwa` rebuilds from `journal.jsonl` and the run records.

## The kernel

The only text that is always loaded: [`harness/kernel.md`](../harness/kernel.md), ten rules, K1 to K10. `rwa init`
writes it into your agent's instruction file. Everything else arrives through `rwa next`, one step at a time.

## Phases and gates

Seven phases, in [`harness/phases.yaml`](../harness/phases.yaml). Phases 4 to 6 repeat for each unit (a screen, a web
state, an endpoint group, a flow). What each phase means in a mode is on that mode's page
([`harness/modes/`](../harness/modes): [api](../harness/modes/api.md), [app](../harness/modes/app.md),
[web](../harness/modes/web.md)).

| # | Phase | The agent produces | Gates before the next phase |
|---|---|---|---|
| 1 | discover | `discovery.json` | G1, G2, G3 |
| 2 | plan | `plan.json` | G4, G7 |
| 3 | scaffold | Port skeleton, config, `mapping.json` | G8, G9, G10, G5, G6 |
| 4 | port | Port code, mapping rows | G11, G12 |
| 5 | prove | Run record | G13, G14, G15 |
| 6 | fix | Port change, or a waiver proposal or a block | G16, G17 |
| 7 | sign-off | `handover.json`, `HANDOVER.md`, proof report | G18 to G22 |

| Gate | Checks |
|---|---|
| G1 | Every `evidence` quote in `discovery.json` is found in the file it names |
| G2 | The original starts with the confirmed command and answers (`rwa start --check`) |
| G3 | The original's fingerprint is recorded |
| G4 | Every discovered route or endpoint is in a unit or in `out_of_scope` with a reason |
| G5 | The noise floor is measured (the original against itself) |
| G6 | The judge config is locked for the approved plan (a plan change after the lock reopens it: `rwa judge relock`) |
| G7 | The plan is approved by a person (or recorded as `auto`) |
| G8 | Both sides build and start |
| G9 | The same seed reaches both sides |
| G10 | One trivial unit can be captured on both sides |
| G11 | One unit in progress per claim |
| G12 | Every original file of the unit has a mapping row, its target exists and every rule id resolves |
| G13 | The original's fingerprint is unchanged |
| G14 | The judge config matches the lock |
| G15 | Both sides are captured fresh in the same run |
| G16 | Only a PASS run record marks a unit passed |
| G17 | Attempt budget (default 20), then the unit is `blocked` with a reason |
| G18 | Every unit is passed and fresh, or listed as an exception |
| G19 | A full re-run from fresh captures |
| G20 | Held-out probes (API mode) |
| G21 | The waiver audit is clean and no waiver is pending |
| G22 | The coverage statement is present |

Unit states: `todo`, `porting`, `proving`, `failing`, `passed`, `stale` (passed, then the judge config, the original,
a file of the unit or a shared file changed), `blocked` (with a reason), `waiting` (passed with a pending waiver),
`flaky` (the verdict flips with no change to the port).

## Rule layers

| Layer | Where | Loaded |
|---|---|---|
| L0 kernel | `harness/kernel.md` | Always |
| L1-L2 mode page | [`harness/modes/<mode>.md`](../harness/modes) | Read whole when needed: `rwa next` names `rwa rules show <mode>` |
| L3 stack playbooks | `stacks/<id>/` | DISCOVER in phase 1; LEAVING and ARRIVING in phases 3 to 6 |
| L4 packs | `packs/<from>-to-<to>/` | Phases 2 to 7, only the areas the unit touches |
| L5 local rules | `.rewrite-anything/rules/` in your project | Always, once they exist |

A higher layer wins. A lower layer may add rules and be stricter, never looser. For one step, `rwa next` prints the
matching stack, pack and local rules (up to 600 words together) and names the mode page; rules that do not fit are
listed by id, and `rwa rules show <id>` prints one. The format and the voice of every rule
file are in [the rule style guide](rules/STYLE.md).

## How strong each guardrail is

| Tier | Means | Strength |
|---|---|---|
| Instructed | A rule in the kernel or a card | The agent can ignore it. Measured by harness evals |
| Tamper-evident | `rwa` on your machine refuses, or records the event in the journal and the report | Catches the ordinary cases: an edited threshold, a skipped step, a changed original. It does not stop a determined agent, which has the same file access as `rwa`. The full re-run at sign-off and the journal committed in git make a rewrite visible |
| Attested | The proof runs in CI: the port is built from the pull request, the judge and its config come from the base commit, the result goes to the proof ledger with an attestation | Changes to the judge config or to `rwa` in the pull request have no effect |

Locally, ordinary changes to the judge are refused or recorded; a determined agent on your own machine is only stopped
by the CI run. The agent cannot argue with the judge in CI. A port that detects it is under test is not defended in
any tier (see the [threat model](threat-model.md)).

## Commands

The harness commands. The existing commands they call (`detect`, `inventory`, `routes`, the comparison commands,
`report`, `waivers audit`) keep working on their own.

| Command | Does |
|---|---|
| `rwa start [--to <target>] [--pack <path or url#commit>]` | Runs detect, writes a prefilled `discovery.json`, opens the journal. `--check` is gate G2 |
| `rwa next [--json] [--unit <id>]` | Prints the current step: what to do, the rules, the file to produce, the check. Changes nothing |
| `rwa validate <artifact>` | Schema, quotes, coverage; each error has a code, a JSON pointer and a fix |
| `rwa approve plan` | The person approves the plan (G7) |
| `rwa waiver propose`, `rwa waiver approve <id>` | A waiver proposal and its approval by a person |
| `rwa judge lock` | End of scaffold: prove the rig on both sides, measure the noise floor, lock the judge config (G8 to G10, G5, G6) |
| `rwa judge relock --reason "..."` | Accept a judge config change, or prove the rig again after a plan change; logged, printed in the report; a config change makes passed units stale |
| `rwa claim <unit> [--as <name>]`, `rwa release <unit>` | Several agents in parallel; a claim has an owner and expires. One agent alone does not need it; `rwa next` asks for a claim once another agent holds a unit |
| `rwa prove <unit>` or `--all` | Checks G13 to G15, runs the mode's comparison, writes a run record |
| `rwa block <unit> --reason "..."` | The honest exit for a unit that cannot pass |
| `rwa status [--verify] [--md or --html]` | The progress board |
| `rwa signoff` | G18 to G22, then the hand-over files |
| `rwa rules show <id or mode>`, `rwa rules add --run <id>`, `rwa rules lint <path>` | Read one rule or a mode page, write a local rule from a run, check rule files |

## Writing rules

- A rule for one framework pair goes in its pack; a rule about one framework goes in its stack playbook. Both need
  evidence: a proof run, a file in a sample port, or an upstream document.
- A new `must` rule names the failure it prevents (a finding from a real run, or an eval case).
- A change to the kernel or a mode page is a harness change: open an issue first, and
  attach the eval results before and after.
- Follow [the rule style guide](rules/STYLE.md).
