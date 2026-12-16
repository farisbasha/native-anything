# Card: pack

Add a migration pair (a pack). Paths and checks: type `pack` in `harness/contrib/types.yaml`. Then read
`harness/contrib/pull-request.md`.

## contrib.pack.01 Read the pack that is closest to yours
- when: type=pack, step=understand
- level: must
- check: review

Read `docs/packs/WRITING-A-PACK.md`, then one pack of the same mode: `packs/express-to-fastify/` (api) or `packs/expo-to-swiftui/` (app).
Do:    copy its folder layout and the voice of its mapping tables.
Don't: invent a new folder layout or manifest field.
Why:   the pack checker and reviewers expect the known layout.

## contrib.pack.02 Create the folder with the scaffold
- when: type=pack, step=scaffold
- level: must
- check: rwa pack ready <id>

Run `rwa new pack <from>-to-<to>` and fill every `TODO(pack)`. A backend (api) pair needs `--mode api`, then `rwa new proof <from>-to-<to>`, your `port/`, `scripts/api-proof/run.sh examples/api-<from>-to-<to> out`, the report copied to `results/`, and `node scripts/api-proof/check.mjs examples/api-<from>-to-<to>`.
Do:    use both scaffolds; edit what they wrote. Without `--mode api` you get an app pack.
Don't: copy a proof folder or write `pack.yaml` by hand, or commit build output in `port/`.
Why:   the scaffolds match the schema and give your proof its own container names and ports.

## contrib.pack.03 Give every mapping evidence you opened
- when: type=pack, step=implement
- level: must
- check: rwa pack check packs/<id> --strict

Each mapping file names its evidence in `mappings/README.md`: a proof run, a file in a sample port or an upstream doc.
Do:    link the upstream page you read and quote the line.
Don't: add a mapping you believe but did not check.
Why:   an agent that follows a wrong mapping fails every port of this pair.

## contrib.pack.04 Leave the status experimental
- when: type=pack, step=implement
- level: must
- check: review

Set `status: experimental` and never claim a verified result. Status comes from the proof ledger.
Do:    say which proof you ran locally; ask for the hosted run (a maintainer adds the `run-proof` label).
Don't: write a pass count, a badge or `verified` into the pack.
Why:   only the proof workflow writes the ledger (kernel C6).

## contrib.pack.05 Run the pack checks before the pull request
- when: type=pack, step=submit
- level: must
- check: rwa pr ready

Run `rwa pack ready <id>`, then `rwa pack check packs/<id> --strict`, `rwa agents sync --check` and `rwa docs check`. `rwa pr ready` runs all four.
Do:    fix each TODO line with the command it prints.
Don't: push with a red line and wait for CI to tell you.
Why:   CI runs the same checks; the local run is faster.
