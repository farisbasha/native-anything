# Card: comparator

Add or change a comparator (a judge change). Paths and checks: type `comparator` in `harness/contrib/types.yaml`. Then read
`harness/contrib/pull-request.md`.

## contrib.comparator.01 Open an issue and read the policy
- when: type=comparator, step=understand
- level: must
- check: review

Read `docs/policies/judge-changes.md` and `docs/contributing/comparator.md`. Open an issue before you write code.
Do:    link the wrong-verdict issue or the run that shows the gap.
Don't: change a comparator to make one port pass.
Why:   a judge change can flip every committed verdict.

## contrib.comparator.02 Create the files with the scaffold
- when: type=comparator, step=scaffold
- level: must
- check: npm test

Run `rwa new comparator <id>`. Fill every `TODO(comparator)`, then add the registry line.
Do:    keep `compare` pure: recorded data in, findings out.
Don't: read a device, the clock or the network inside `compare`.
Why:   conformance runs the comparator on recorded inputs only.

## contrib.comparator.03 Commit the planted-defect and benign tables
- when: type=comparator, step=implement
- level: must
- check: rwa conformance <id> --out docs/trust

Run `rwa conformance <id> --out docs/trust` and commit the table it writes.
Do:    commit the generated table unchanged.
Don't: type or edit numbers in `docs/trust/`.
Why:   the tables are the evidence; CI regenerates them.

## contrib.comparator.04 Show the self-test before and after
- when: type=comparator, step=implement
- level: must
- check: rwa selftest --compare docs/trust/selftest.json

Run `rwa selftest --compare docs/trust/selftest.json` and paste the table. List every verdict that flips.
Do:    "Verdict flips: none" only when the compare says so.
Don't: loosen a default without an accepted RFC.
Why:   a looser judge passes differences nobody approved.

## contrib.comparator.05 Run the checks
- when: type=comparator, step=submit
- level: must
- check: rwa pr ready

Run `npm run lint`, `npm run typecheck`, `npm test`, the conformance and the self-test compare, or `rwa pr ready --type comparator`.
Do:    use the judge-change template it prints.
Don't: split the table from the code into another pull request.
Why:   reviewers need code and evidence together.
