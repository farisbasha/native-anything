# The proof ledger

A pack's status (`experimental`, `verified`, `stable`) is **computed from a ledger of proof runs**. Nobody types it
into `pack.yaml`, and nothing a contributor writes in a pack can raise it.

## Where it lives

The ledger is the `proofs` branch of this repository. `main` holds no generated proof state, so there are no bot
pull requests and no merge conflicts. Only one workflow writes the branch: `.github/workflows/prove-publish.yml`.

```text
<pack-id>/<date>-<run-id>/meta.json     who ran what: pack, kind, result, run URL, judge commit, port tree, stack versions
<pack-id>/<date>-<run-id>/report.json   the parity report of that run (covered by a GitHub artifact attestation)
```

Entries are appended, never edited. `rwa ledger pull` copies the branch into `./proofs` (git-ignored); the CLI reads
`--ledger <dir>`, then `RWA_LEDGER`, then `./proofs`.

```bash
node dist/src/cli.js ledger pull               # fetch the proofs branch into ./proofs
node dist/src/cli.js ledger list               # every entry, with its provenance
node dist/src/cli.js ledger show express-to-fastify
node dist/src/cli.js ledger verify --attest    # hashes, and `gh attestation verify` on every attested report
node dist/src/cli.js pack check --all          # status per pack, computed from the ledger
```

Without a ledger, `rwa pack check` says so and counts every pack as `experimental`.

## How an entry gets in

1. A maintainer starts **API proof (hosted)** or **Web proof (hosted)** (Actions tab; web proofs: [web-proofs.md](web-proofs.md)) with a pack id, optionally `port_ref` (a pull request's
   commit), `pr` (a number to comment on) and `kind`. The `build-port` job builds the contributor's port with no token.
   The `judge` job runs from the judge commit, builds `rwa`, builds the original from its pinned commit, runs the proof,
   and uploads the report with a small `proof-meta.json` ([API proofs](api-proofs.md)).
2. **Proof ledger (publish)** starts when that run finishes. It runs the default branch's code only, never the port's.
   `rwa ledger add` refuses the run unless:
   - it was started by `workflow_dispatch` or `schedule` (a pull-request run never writes the ledger), and
   - the judge commit is an ancestor of `main` (a contributor cannot change how they are judged), and
   - the report is read as data: only `parity-report.v0.json` from the judge's own artifact, schema-checked; the verdict
     is recomputed from it (`pass`, `fail`, or `error` when there is no valid report). Files a port drops elsewhere are never read.
3. The report is hashed, **attested** (`actions/attest-build-provenance`: report, to this workflow run, to this
   commit), and the entry is pushed to `proofs`. Anyone can check it:
   `gh attestation verify report.json --repo farisbasha/rewrite-anything`.

`meta.json` records: pack, kind, result, run (id, URL), judge commit, the port's git tree hash and commit, the stack
versions actually used (probed inside the port image), waiver count, and provenance (`attested` or `migrated`).

## How the status is computed

`rwa pack check`, the catalog (`rwa pack catalog`), packaging (`scripts/stage-packs.mjs`) and `rwa assess` all call
the same function (`checkPack`, with the ledger):

| Status | Gate |
| --- | --- |
| `experimental` | Anything else. Shown in the catalog, not shipped in npm. |
| `verified` | The newest entry of kind `prove` or `repro` is a `pass`, intact (hash matches) and well formed (trusted repository, attestation block); the pack passes its structural checks; evidence for every mapping; no `TODO(pack)`; the examples licence is decided. |
| `stable` | Verified, two or more maintainers, three passing proofs in a row (at least two of them scheduled `repro` runs), the newest from the last 180 days. |

A newer failing entry demotes the pack; a newer passing one restores it. Entries of kind `fresh` (monthly run on the
newest stack versions) never decide the status;; the monthly run exists to show where the ecosystem moved.

`port-changed` is shown next to the status when the port folder in the checkout is not the tree that was proven.
It does not demote by itself; re-run the proof.

### Migrated entries

When the ledger was introduced, the three verified API packs (express-to-fastify, flask-to-fastapi, spring-to-nestjs)
were seeded from the fields they used to carry. Those entries have provenance `migrated`: the catalog says
"reproduced in CI, not yet attested". They count for `verified` until the first maintainer-dispatched proof adds an
attested entry on top.

## What the ledger does not defend against

- A port that recognises the test and behaves differently. The defence is the corpus in the proof folder, which the
  judge supplies, and the `wrong-verdict` dispute path, not the pipeline.
- The iOS simulator runs as the runner's own user, so an iOS port could in principle touch the judge's files in the
  same job. iOS proofs are therefore labelled "hosted macOS, shared user" and a maintainer reads the port source before
  promotion (see [what each mode needs](proof-requirements.md)).
- Whoever can push to the `proofs` branch. Restrict it to the workflow in the repository rulesets (a maintainer step:
  Settings, Rules, new branch ruleset for `proofs`: block deletions and force pushes, restrict updates to the
  GitHub Actions app).

## Adding or changing things

- A new mode of proof writes the same two files: produce a parity report in a judge job, upload it with a
  `proof-meta.json` (`scripts/api-proof/meta.mjs` shows the shape), and add the workflow name to `prove-publish.yml`.
- Do not read status from `pack.yaml` anywhere. `status`, `proof.reproduced_in_ci` and `proof.ci_run` are deprecated;
  the checker warns and ignores them. `proof.report` and `proof.board` are links to a committed showcase run.
- Tests: `test/ledger.test.ts` (publish rules, tampering, CLI), `test/pack-check.test.ts` (the ladder). Run them with
  `npm test`.
