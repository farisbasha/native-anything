---
when: phase=prove
---
# Phase 5: prove (one unit)

Run `rwa prove <unit>`. It checks G13 original unchanged, G14 judge config matches the lock, G15 fresh capture of both sides, then judges and writes a run record. Only that record moves the unit.

## prove.01 Prove through rwa prove only
- level: must
- check: G15

Run `rwa prove <unit>`. It resets both sides and captures them in the same run.
Do: `rwa prove articles-read`.
Don't: report a result from an older capture, a cached port capture or a run you judged by eye.
Why: G16 counts only run records written by `rwa prove`.

## prove.02 Read the whole result before you change code
- level: should
- check: review

Read every finding, its numbers and its fix hint, and open the diff images or exchanges it names. Write down which findings share one cause.

## prove.03 Restore the reference when prove refuses
- level: must
- check: G13, G14

On `original-changed`, restore the original's files with git and prove again. On `judge-config-changed`, restore the config, or go through K4.
Do: `git checkout -- <original path>` then `rwa prove <unit>`.
Don't: run `rwa judge relock` to get past a refusal you caused.
Why: the refusal means the comparison is no longer against the reference.

## prove.04 Re-run only after a change to the port
- level: must
- check: `rwa status` shows the unit as `flaky`, not `passed`, when its verdict flips with no port change

Change the port between two proofs of the same unit.
Do: fix, then prove.
Don't: prove the same code again and again until noise gives a PASS.
Why: a verdict that flips with no code change is noise, and the unit is marked `flaky`.
