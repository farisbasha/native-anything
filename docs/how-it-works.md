# How it works

<!-- The one source of the loop description. `rwa agents sync` copies the part between the markers into README.md,
docs/agents.md and llms.txt, and the docs site builds its landing steps from it (site/scripts/prepare.mjs). Edit it
here only; `rwa agents sync --check` fails when a copy differs. Links are relative to this file; each copy gets them
rebased. -->

<!-- rwa:how-it-works:source:start -->
rewrite-anything is a migration harness for coding agents: rules for every phase, a state file that says what to do
next, and a deterministic judge that decides when a step is done. Your agent reads the code and writes the port. `rwa`
picks the next step, checks the shape of what the agent wrote, and judges the result. No model is part of the verdict.

```sh
rwa start          # detect the stack, open the migration in .rewrite-anything/
rwa next           # the one step to do now: what to do, its rules, the file to produce, the check
rwa prove <unit>   # run old and new side by side on fresh captures; only PASS marks the unit done
rwa signoff        # every unit passed and fresh, a full re-run, then the hand-over
```

**Rules.** Ten short kernel rules ([harness/kernel.md](../harness/kernel.md)) are always loaded: run `rwa next`, never
edit the original, never loosen the judge, one unit at a time. A difference the port cannot remove goes to a person
with `rwa waiver propose`, never into the judge config. Everything else (one page per mode, the stack playbooks and
the pack for your pair) is reached from `rwa next`, only for the step at hand.

**State.** `.rewrite-anything/` holds a hash-chained journal, the plan and the run records. The state is derived from
them, never typed in: a unit is passed because a run record says so. A new session, or another agent, runs `rwa next`
and continues at the right step.

**Judge.** `rwa prove` compares the original and the port with scripts: pixels and element frames for screens; HTTP
responses, database rows, emails and webhooks for backends. The judge config is locked once the rig works, so a
loosened threshold is refused until someone runs `rwa judge relock`, which is recorded in the journal and the
hand-over. Locally, ordinary changes to the judge are refused or recorded; a determined agent on your own machine is
only stopped by the CI run, where the judge comes from the base commit ([how strong each guardrail is](harness.md#how-strong-each-guardrail-is)).
<!-- rwa:how-it-works:source:end -->

Every command: [the migration loop](loop.md). Phases, gates and rule layers: [the migration harness](harness.md).
