# Card: adapter

Add an API importer, database adapter or sink. Paths and checks: type `adapter` in `harness/contrib/types.yaml`. Then read
`harness/contrib/pull-request.md`.

## contrib.adapter.01 Read the adapter guide
- when: type=adapter, step=understand
- level: must
- check: review

Read `docs/contributing/adapters.md` and one adapter in `examples/adapters/`.
Do:    decide first: a command adapter in any language (no core edit) or a built-in one.
Don't: edit core API code to fit your adapter.
Why:   the registries are built so an adapter needs no core edit.

## contrib.adapter.02 Create the files with the scaffold
- when: type=adapter, step=scaffold
- level: must
- check: rwa conformance <kind> -- <command>

Run `rwa new importer|db-adapter|sink <id>`. It prints the exact conformance command; run it before you change anything.
Do:    start from a passing scaffold and keep it passing.
Don't: write the adapter protocol by hand.
Why:   a scaffold that passes first tells you any later failure is yours.

## contrib.adapter.03 Keep calls bounded and state restored
- when: type=adapter, step=implement
- level: must
- check: review

Every external call has a timeout. A database adapter restores the state it changed. No network beyond what the README documents.
Do:    a timeout and a cleanup step in the same file.
Don't: an unbounded wait on a socket.
Why:   a hung adapter hangs every proof that uses it.

## contrib.adapter.04 No new runtime dependency
- when: type=adapter, step=implement
- level: must
- check: rwa pr ready

A command adapter brings what it needs in its own folder. A built-in one uses the Node standard library.
Do:    write the small parser yourself.
Don't: add a package to `package.json`.
Why:   kernel C10; `rwa pr ready` reports `package.json` as out of scope.

## contrib.adapter.05 Run the checks
- when: type=adapter, step=submit
- level: must
- check: rwa pr ready

Run `rwa conformance <kind> -- <command>`, then `npm run lint`, `npm run typecheck` and `npm test`. Paste the conformance table.
Do:    paste the table into the pull request.
Don't: describe the conformance result in words.
Why:   the table is the evidence a reviewer checks.
