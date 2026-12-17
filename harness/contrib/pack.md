# Card: pack

Add a migration pair (a pack). Rules 01 to 05 hold for the whole path. Then read these cards in order, one per step:
`pack/1-original.md`, `pack/2-prereg.md`, `pack/3-port.md`, `pack/4-prove.md`, `pack/5-fails.md`, `pack/6-submit.md`,
and the card of your proof kind: `pack-api.md`, `pack-web.md` or `pack-app.md`. Paths and checks: type `pack` in
`harness/contrib/types.yaml`. Last, `harness/contrib/pull-request.md`.

## contrib.pack.01 Read the pack that is closest to yours
- when: type=pack, step=understand
- level: must
- check: review

Read `docs/packs/WRITING-A-PACK.md`, then one pack of your proof kind: `packs/express-to-fastify/` (api), `packs/vue-to-react/` (web) or `packs/expo-to-swiftui/` (app).
Do:    copy its folder layout and the voice of its mapping tables.
Don't: invent a new folder layout or manifest field.
Why:   the pack checker and reviewers expect the known layout.

## contrib.pack.02 Create the folder with the scaffold
- when: type=pack, step=scaffold
- level: must
- check: rwa pack ready <id>

Run `rwa new pack <from>-to-<to>` (add `--mode api` for a backend). It writes `proof/PREREG.md`, `proof/PORT-LOG.md` and `proof/DEFECTS.md` too. A backend then runs `rwa new proof <from>-to-<to>`.
Do:    edit what the scaffolds wrote; fill every `TODO(pack)`.
Don't: copy a proof folder or write `pack.yaml` by hand, or commit build output.
Why:   the scaffolds match the schema and give your proof its own names and ports.

## contrib.pack.03 Give every mapping evidence you opened
- when: type=pack, step=implement
- level: must
- check: rwa pack done <id>

Each mapping file names its evidence in `mappings/README.md`: a proof run, a port log entry, a file of your port or an upstream page.
Do:    link the upstream page you read and quote the line.
Don't: add a mapping you believe but did not check.
Why:   an agent that follows a wrong mapping fails every port of this pair.

## contrib.pack.04 Leave the status experimental
- when: type=pack, step=implement
- level: must
- check: rwa pack done <id>

Write no status, pass count, badge or `verified` into the pack. The status comes from the proof ledger.
Do:    report your local run as a local run.
Don't: write a hosted run's result before a maintainer ran it.
Why:   only the proof workflow writes the ledger (kernel C6).

## contrib.pack.05 Run the pack checks before the pull request
- when: type=pack, step=submit
- level: must
- check: rwa pr ready

Run `rwa pack ready <id>` and `rwa pack done <id>` while you work. `rwa pr ready` runs the checks and, for a pack without a proof on `main`, the definition of done.
Do:    fix each TODO line with what it names.
Don't: push with a red line and wait for CI to tell you.
Why:   CI runs the same checks; the local run is faster.
