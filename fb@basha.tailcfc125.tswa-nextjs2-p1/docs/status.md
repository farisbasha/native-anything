# Migration state (`rwa status`)

A migration keeps everything needed to resume in `.rewrite-anything/` of the project root: `discovery.json`,
`plan.json`, `mapping.json`, `journal.jsonl`, `judge.lock` and `state.json`. They are small and meant to be committed
with the port. Prove records (`.rewrite-anything/proofs/`) stay out of git; the journal holds their digests.

```
rwa status             # phase, gates, every unit's state, waivers, problems
rwa status --json      # the same as rewrite-anything/state@0
rwa status --verify    # also replay the hash chain and check every prove record; exit 1 if broken
```

## The journal is the source of truth

`journal.jsonl` has one event per line (`migration-started`, `artifact-accepted`, `gate-passed`, `plan-approved`,
`unit-claimed`, `run-recorded`, `judge-locked`, `waiver-proposed`, `unit-blocked`, `signed-off`, ...). Only rwa
commands append to it. Each line carries the hash of the line before, so a removed or edited line shows up as
`journal-broken`, and rwa refuses to append to a broken journal. Restore it from git.

`state.json` is a cache: `rwa status` (and every harness command) rebuilds it from the journal and the files on disk,
and `--verify` reports `state-edited` when the old copy differed.

This is tamper-evident, not tamper-proof: anything on your machine can rewrite the whole chain. What still catches a
full rewrite is the fresh re-run at sign-off, the journal committed in git, and the proof run in CI from the base
commit.

## How a unit's state is decided

| State | When |
|---|---|
| `todo` | No run yet, not claimed |
| `porting` | Claimed, no run yet |
| `failing` | The newest run did not pass |
| `passed` | The newest run passed, with the locked judge config, and every fingerprint still matches |
| `stale` | It passed, then the judge config, the original, a file of the unit or a shared file changed (`stale_because`) |
| `flaky` | A PASS and a FAIL with no change to the port, the original or the judge |
| `waiting` | It passed using a waiver nobody has approved yet |
| `blocked` | `rwa block <unit> --reason`, or the attempt budget (20 runs that did not pass) is used |

## Fingerprints

| Fingerprint | Over | A change means |
|---|---|---|
| original | The files of the original folders (`plan.original.dirs`, else the stack folders in discovery.json): git's tracked and untracked files, else a walk; dependency and build folders are skipped | `original-changed` |
| judge | The judge config without the keys that only run the two sides (`old`, `new`, `original`, `native`, `outDir`, `seed`, `build`, `start`, `title`), plus the content of every corpus file it names | `judge-config-changed` |
| unit | The port files matching the unit's `port_paths` | that unit is stale |
| shared | The port files matching `shared_paths` | every passed unit is stale |

## Phases

The phase table is data: [`harness/phases.yaml`](../harness/phases.yaml). The phase is the first one whose gates are
not met; the unit loop (port, prove, fix) picks a claimed unit, then a stale one, then a failing one, then the next
`todo` unit whose dependencies passed.

## Contributors

The derivation is in `src/core/harness/state.ts` and reads only the journal and files: never `state.json`. A new event
type goes into `src/core/schema/journal.v0.json` (enum) and `EventType` in `src/core/harness/journal.ts`. A new gate
gets a row in `harness/phases.yaml` and a check in `setupGates` or in the command that records it. Tests:
`npm run build && node --test dist/test/harness/state.test.js`; `test/harness/project.ts` builds a throwaway project.

## The board

```
rwa status --md      # writes .rewrite-anything/BOARD.md
rwa status --html    # writes .rewrite-anything/BOARD.html (one page, no scripts, no network requests)
```

Both show the same: the phases with their gates ticked, every unit with its state, attempts, last run, who claimed it
and why it is not passed, files changed outside a unit's paths, waivers with who decided them, judge relocks, blocked
units for you to decide on, and the problems that stop the work.
