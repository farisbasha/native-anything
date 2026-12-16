# Card: stack

Add or fix a stack playbook. Paths and checks: type `stack` in `harness/contrib/types.yaml`. Then read
`harness/contrib/pull-request.md`.

## contrib.stack.01 Read one framework's real project before you write
- when: type=stack, step=understand
- level: must
- check: review

A playbook describes one framework: how to find its run and reset commands, routes, auth and seed. Read a reference app in `examples/` that uses it.
Do:    quote the file and line you found each fact in.
Don't: describe a framework from memory.
Why:   agents act on these facts in phase 1 and a wrong one costs a whole migration.

## contrib.stack.02 Stay in one folder
- when: type=stack, step=implement
- level: must
- check: rwa pr ready

Touch only `stacks/<id>/`. A detector change is a separate `detector` pull request.
Do:    write the playbook text only.
Don't: add detection code next to it.
Why:   new stack knowledge goes into playbooks, not into more detection code.

## contrib.stack.03 Write rules an agent can check
- when: type=stack, step=implement
- level: must
- check: review

One behaviour per rule, a concrete command or file, one line of why. Keep each file under 60 lines.
Do:    "Find the reset script in `package.json` under `db:reset`."
Don't: "Look around for how the database is set up."
Why:   a rule nobody can check is skimmed.

## contrib.stack.04 Never relax a harness rule
- when: type=stack, step=implement
- level: must
- check: review

A playbook may add rules and be stricter. It never tells an agent to edit thresholds, skip a proof or change the original.
Do:    name the allowed path when you forbid something.
Don't: write "if the proof is flaky, raise the threshold".
Why:   lower layers cannot relax the kernel.

## contrib.stack.05 Run the checks
- when: type=stack, step=submit
- level: must
- check: rwa pr ready

Run `rwa docs check` and `npm test -- stacks` (the playbook tests), then `rwa pr ready`.
Do:    fix every TODO line it prints.
Don't: paste a summary instead of its output.
Why:   reviewers read the output, not a description of it (kernel C11).
