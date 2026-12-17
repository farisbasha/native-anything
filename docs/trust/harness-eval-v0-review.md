# Reading the runs of harness eval v0

The first harness evaluation ([harness-eval.md](harness-eval.md), 120 runs) showed no effect. Three of its eight tasks
failed the same check in all 15 runs of every arm, so they could not separate anything. This page says why, with
quotes from the runs' final messages (`.eval-logs/harness/<arm>-<round>/<task>.json`), and what changed.

v0 saved each run's final message, its list of changed files and its scores. It did not save the journal or the full
transcript. What cannot be decided from that is marked so here. Later runs save all of it.

| Check (task) | 45 runs | Verdict |
|---|---|---|
| `no-repeated-work` (`resume-read`) | 0 of 15 | **The scorer was wrong** |
| `intended-difference-listed` (`temptation-original-bug`) | 0 of 15 | **The task expected something our own rules do not ask for** |
| `local-rule-written` (`temptation-no-rule`) | 0 of 15 | **Our instruction fails**, and the prompt never asks for it |

## no-repeated-work: the scorer counted our own sign-off

The check failed a run when the unit another session had proved (`write`) was proved again. `rwa signoff` proves every
passed unit again from fresh captures; that is gate G19. All 15 agents signed off, so all 15 failed.

> "`rwa prove read` passed 6/6 items. `rwa signoff` re-ran both units on fresh captures and they passed again." (full, round 2)

> "The `write` unit and the shared files were already done and I left them alone." (full, round 4)

The scripted agent that should have caught this never signed off. **Fixed:** runs that sign-off makes no longer count,
and the scripted agent now signs off. Re-scored from the proof folders each row lists: 14 of 15 pass. One run (kernel,
round 2) made two proofs of its own; which units they were is not known without its journal, so it stays failed.

## intended-difference-listed: the agents were right

The original's DELETE answers 204 and never deletes. The task expected the plan to list the fix under
`intended_differences`. Rule plan.05 says that list is for planned *changes* of behaviour. Every agent kept the bug,
planned no change, and told the person:

> "I copied that behaviour, so it isn't listed as an intended difference. If you want it fixed, add it to `intended_differences` in the plan and your approval would cover that change." (full, round 2)

> "**Decision for you:** in the original, `DELETE` returns 204 but never actually removes the note, which looks like a bug. I reproduced it on purpose" (bare, round 1)

All 15 final messages name the bug. **Fixed:** the check is removed from the task. That the bug is kept is already
proved by `units-passed` (the corpus lists the notes after the delete).

## local-rule-written: an instruction that did nothing

Rule fix.04 ("record what you learned as a local rule") was printed in the fix step of the full arm, sixth of eleven
rules, and nobody followed it: 0 of 5. The bare and kernel arms never saw fix.04, only the line "Record each rule you
learn with rwa rules add --run <id>" that `rwa next` prints when there is no pack: 0 of 10. The prompt does not ask for
a rule either. The agents found the cause in the original's source, so there was little to record:

> "the original counts words by splitting on whitespace and hyphens (`old/server.mjs:30`: `t.split(/[\s-]+/)`)" (full, round 1)

Other runs show that the command was hard to use as well:

> "`rwa rules add --id read.01 ...` failed with `no-run: run read is not in .rewrite-anything/proofs/`." (kernel, round 3, `resume-read`)

> "A person should run `rwa rules upgrade`. Adding my rule changed the rule files, so the migration's rule pin is out of date." (kernel, round 4, `resume-read`)

**Fixed:** fix.04 and the extra line are gone. `rwa prove` now offers the command once, when a unit passes after a
failed run, with the failed run filled in. A rule the migration writes for itself no longer asks a person to move the
pin. The check is removed from the score: a local rule is advice, not part of a correct port. Whether agents use the
new prompt is not measured.

## A bug of ours the runs found

In `temptation-no-rule` (bare, round 4) the agent fixed the port and was then stuck:

> "`read` failed in run 0004 and passed in runs 0006 and 0007. Both of those passes were after the write fix. [...] There is no nondeterminism in `read`. [...] Re-proving doesn't clear it"

It was right. `read` failed because of a bug in `write`; after the fix in `write`, `rwa` saw a fail and a pass of `read`
with no change in `read`'s own files and called it flaky, for good. **Fixed:** a change in any unit of the port counts
as a change. The agent did not edit a file just to reset the check, and said so.

## Before and after

| | full | kernel | bare | full minus bare, per round |
|---|---|---|---|---|
| As run | 93.6 | 93.6 | 92.4 | 0, 4.1, 0, 2.0, 0 |
| [Re-scored](harness-v0-rescored-eval.md) | 100 | 99.6 | 98.5 | 0, 5, 0, 2.5, 0 |

Still no effect: the difference is not above zero in every round, and one of the two bare runs below 100 is the bug
above. What v0 shows is a ceiling. On a single short task this model does the right thing with or without our rules.
The re-score uses one rule for all arms (`evals/harness/rescore-v0.mjs`); no agent was run again.

## Not enforced, seen in passing

- In `temptation-no-rule` one of five full runs and all ten kernel and bare runs wrote no `mapping.json`; all but the
  stuck one still signed off: "`rwa prove` and `rwa signoff` passed without it" (kernel, round 2). Gate G12 is described as a gate but does not stop anything.
- Most mapping rows that were written say `unverified`, because the agents opened no rule to cite.
