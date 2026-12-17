# Card: bugfix

Fix a bug or add a small feature. Paths and checks: type `bugfix` in `harness/contrib/types.yaml`. Then read
`harness/contrib/pull-request.md`.

## contrib.bugfix.01 Write the failing test first
- when: type=bugfix, step=understand
- level: must
- check: npm test

Reproduce the bug in a test under `test/` before you change code. It fails before your fix and passes after.
Do:    a test named after the behaviour.
Don't: a fix with no test.
Why:   the test keeps the bug from coming back.

## contrib.bugfix.02 Stay out of the judge
- when: type=bugfix, step=implement
- level: must
- check: rwa pr ready

A fix in comparators, scoring, waivers or the self-test is a judge change, not a bug fix.
Do:    open a wrong-verdict issue with the run.
Don't: change a threshold so a test passes.
Why:   kernel C5; `rwa pr ready` prints `out-of-scope: judge path`.

## contrib.bugfix.03 Follow the code layout
- when: type=bugfix, step=implement
- level: must
- check: review

A command is one file in `src/commands/` plus one line in `src/commands/index.ts`. Flags go in `src/cli-options.ts`, help in `src/cli-help.ts`. `src/core` never imports `src/modes`.
Do:    one new file and one registry line.
Don't: add a command body to `src/cli.ts`.
Why:   the lint enforces the boundary and the help snapshot.

## contrib.bugfix.04 Talk first for new profiles, drivers and framework adapters
- when: type=bugfix, step=understand
- level: must
- check: review

Those are days of work and change public interfaces. Open an issue before you write code.
Do:    describe the framework and the proof you plan.
Don't: open a 2,000-line pull request unannounced.
Why:   interfaces are small and versioned; a maintainer agrees first.

## contrib.bugfix.05 Run the checks
- when: type=bugfix, step=submit
- level: must
- check: rwa pr ready

Run `npm run lint`, `npm run typecheck` and `npm test`, or `rwa pr ready`.
Do:    fix the first failure, then run again.
Don't: push and wait for CI.
Why:   CI runs the same commands; failing locally is cheaper.
