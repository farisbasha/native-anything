# Card: harness-rule

Change a harness rule. Paths and checks: type `harness-rule` in `harness/contrib/types.yaml`. Then read
`harness/contrib/pull-request.md`.

## contrib.harness-rule.01 Open an issue first
- when: type=harness-rule, step=understand
- level: must
- check: review

A change to the kernel, a phase or mode card or a contributor card changes what every agent does. Describe the failure you saw in an issue.
Do:    link the transcript or run where an agent went wrong.
Don't: send a rewrite of a card as the first contact.
Why:   rule changes are measured, not argued.

## contrib.harness-rule.02 Write the failing case before the rule
- when: type=harness-rule, step=implement
- level: must
- check: review

A new `must` rule names the eval task or the run it fixes. Without one it is a `should`.
Do:    add the temptation task, then the rule.
Don't: add a rule because it reads well.
Why:   ten followed rules beat fifty skimmed ones.

## contrib.harness-rule.03 Follow the rule format
- when: type=harness-rule, step=implement
- level: must
- check: npm test -- contrib

One `##` per rule: id, title, then `when`, `level`, `check`, and Do, Don't, Why. Cards stay under 60 lines.
Do:    say what to do instead of every prohibition.
Don't: soften a rule with hedge words; put the condition in `when`.
Why:   a rule that only forbids invites a workaround.

## contrib.harness-rule.04 Edit the source, then sync
- when: type=harness-rule, step=implement
- level: must
- check: rwa agents sync --check

Edit `harness/`. Run `rwa agents sync` and commit what it wrote.
Do:    change `harness/contrib/types.yaml` and let sync rewrite AGENTS.md.
Don't: edit AGENTS.md, CLAUDE.md or a marked block by hand.
Why:   generated files are compared in CI (kernel C8).

## contrib.harness-rule.05 Run the checks
- when: type=harness-rule, step=submit
- level: must
- check: rwa pr ready

Run `rwa agents sync --check`, `rwa docs check` and `npm test -- contrib`, or `rwa pr ready`.
Do:    attach the eval table before and after the change.
Don't: claim an effect without a committed eval result.
Why:   rule changes need an eval diff like judge changes need a self-test.
