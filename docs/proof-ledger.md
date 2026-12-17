# The proof ledger

A pack's status (`experimental`, `verified`, `stable`) is **computed from a ledger of proof runs**. Nobody types it
into `pack.yaml`, and nothing a contributor writes in a pack can raise it. The same rules without the jargon:
[the proof rules in plain words](proof-rules.md).

## Where it lives

The ledger is the `proofs` branch of this repository. `main` holds no generated proof state, so there are no bot
pull requests and no merge conflicts. Only one workflow writes the branch: `.github/workflows/prove-publish.yml`.

```text
<pack-id>/<date>-<run-id>[-<app>]/meta.json     who ran what: pack, kind, result, run URL, judge commit, port tree, stack versions
<pack-id>/<date>-<run-id>[-<app>]/report.json   the proof report of that run (covered by a GitHub artifact attestation)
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
   - the report is read as data: only `proof-report.v0.json` from the judge's own artifact, schema-checked; the verdict
     is recomputed from it (`pass`, `fail`, or `error` when there is no valid report; `cancelled`, see [Cancelled runs](#cancelled-runs)). Files a port drops elsewhere are never read.
3. The report is hashed, **attested** (`actions/attest-build-provenance`: report, to this workflow run, to this
   commit), and the entry is pushed to `proofs`. Anyone can check it:
   `gh attestation verify report.json --repo farisbasha/rewrite-anything`.

`meta.json` records: pack, kind, result, run (id, URL), judge commit, the port's git tree hash and commit, the stack
versions actually used (probed inside the port image), waiver count, provenance (`attested` or `migrated`) and,
when the proof ran on another application than the pack's first reference, `app` (a slug such as `driftnote`).

## How the status is computed

`rwa pack check`, the catalog (`rwa pack catalog`), packaging (`scripts/stage-packs.mjs`) and `rwa assess` all call
the same function (`checkPack`, with the ledger):

| Status | Gate |
| --- | --- |
| `experimental` | Anything else. Shown in the catalog, not shipped in npm. |
| `verified` | The newest entry of kind `prove` or `repro` is a `pass`, intact (hash matches) and well formed (trusted repository, attestation block); the pack passes its structural checks; evidence for every mapping; no `TODO(pack)`; the examples licence is decided. |
| `stable` | Verified, two or more maintainers, three passing proofs in a row (at least two of them scheduled `repro` runs), the newest from the last 180 days. |

A newer failing entry demotes the pack; a newer passing one restores it, **for the same application**. Entries of kind `fresh` (monthly run on the
newest stack versions) never decide the status;; the monthly run exists to show where the ecosystem moved.

`port-changed` is shown next to the status when the port folder in the checkout is not the tree that was proven.
It does not demote by itself; re-run the proof.

### More than one application

A pack proven on one application is weaker than one proven on two. Entries carry an optional `app` slug (written by
the publish workflow from the config that ran, never typed by a contributor); an entry without it is the pack's first
reference application (Streakly for the two Expo packs). The rules:

- `verified` needs the **newest** proof of **every** application to pass. A failing second application demotes the pack
  and is named in the reason (`the latest proof of application "driftnote" failed (run url)`); a later pass on another
  application never restores it, only a pass of that application does.
- `stable` counts one application's passes in a row (the first application's), and the age of the proof is the age of the
  oldest application's newest proof, so a second application can neither stand in for a missing re-proof nor freshen an
  old one.
- Nothing gets easier: a pack with one application behaves exactly as before, and adding an application can only add
  conditions. Entries written before the field existed are read as the first application.

### Application aliases

Entries are never edited. When a proof recorded the right application under a wrong name (a web proof that set `app` for the
pack's first application, say), `pack.yaml` can declare that the name is an application the pack already has:

```yaml
applicationAliases:
  saas-starter: ""      # entries recorded as "saas-starter" are the first application
```

An application **is its original**: the repository and the commit it was pinned to. An alias is accepted for an entry only when
that entry's original equals the original of the target application's newest entry:

- New entries record `original` themselves. The judge-side meta scripts write it from the judge checkout, never from the port: an
  API proof's `pins.env` (`OLD_REPO`, `OLD_SHA`), a web proof's `original` field in `web-proof.json` (whose `sha` must appear in its
  build-original script, `scripts/web-proof/check.mjs`).
- For an entry recorded before the field existed, `rwa pack check` reads the same files with git at the entry's recorded judge
  commit (attested and on `main`): `pins.env` for an API proof; for a web proof the `original` field, else the one 40-character
  commit its build-original script names, with the repository of its `REPO=` line or of the `pins.env` it checks (which must pin
  that same commit). A judge commit missing from a shallow clone is fetched once from origin.
- The port is not part of the identity: a dependency bump of the port does not make another application.

When the original cannot be read (git or the commit unavailable, no pin, a script that names more than one commit) or the two
differ, the entry keeps its own name, so it still decides as that application, and `rwa pack check` reports an
`application-alias` error that names the entry and the reason. An alias only moves entries: a newer failing entry under the
aliased name fails the target application, and two different originals are never counted as one. The catalog shows a merged
entry as `web entry recorded as saas-starter, same original`. `nextjs-to-laravel` declares the first alias.

### More than one surface

A pack can claim more than one thing to port: iOS, Android, web pages, an HTTP API. These are its **surfaces** (`surfaces:` in
`pack.yaml`; `platforms:` is the older name of the same list and still works). Default: an API pack claims `api`; an app pack its
target's natural ones (swiftui iOS, jetpack-compose Android, flutter and expo both, a web target web). A full-stack pack that is
proven by the web proof (pages) and the API proof (endpoints) declares `surfaces: [web, api]`. `rwa pack check` rejects a
`to.platform` the list leaves out, and `--strict` (CI runs it for every verified pack) requires `surfaces:` for an app pack whose
target has no default.

Every entry carries `surface` (`ios`, `android`, `web` or `api`), written by `rwa ledger add` from the name of the workflow it
records (iOS proof, Android proof, Web proof, API proof), never from `proof-meta.json`; the scheduled re-proofs, which carry the
schedule's name, take it from their `mode` (api or web). An entry from before the field existed is read the same way.

- `verified` needs the newest deciding proof of **every** declared surface, for **every** application, to pass. A surface without a
  proof is a reason of its own (`no web proof yet`); a failing one is named (`the latest proof on web failed`). A later pass on
  one surface never hides a failure on another: an API pass cannot cover for an earlier web failure.
- A proof on a surface the pack does not claim does not decide.
- The catalog, the README table and the docs site show one mark per surface when a pack claims more than one or one that is not an
  API: `iOS ✓, Android ✗ (4/5)`, `Web ✗ (2/3), API ✓`.
- The catalog and the site's pack page say it plainly: `proven on 2 applications`, `proven on 1 application`, or
  `1 of 2 applications pass (driftnote does not)`. A failing application is listed, never dropped.
- A second application is recorded only for its pinned source (repository and commit are fixed in the workflow, so a
  run against another commit of the same app is not recorded): `android-proof.yml` and `ios-proof.yml` map
  `examples/driftnote-compose|swiftui/rewrite-anything.config.json` to `app: driftnote` of `expo-to-compose` and
  `expo-to-swiftui`. To add an application: a config under `examples/`, its pinned `LEDGER_<APP>_*` values and one case in
  the "Which application this run is a ledger proof for" step.

### Cancelled runs

A maintainer can cancel a proof run before it finishes. Skipping such a run would let anyone with that right hide a failing proof;
recording it as a failure would demote a pack for nothing. So:

- A run is **cancelled** only when GitHub names the person: the annotation `The run was canceled by @<login>.` on its cancelled job,
  read by the publish workflow (`scripts/run-cancelled-by.mjs`), never from the run's artifact. A job that hit its time limit is
  also stopped by GitHub, but names nobody: it stays an `error`, so a port that hangs still fails. A step can print an
  annotation with any text, so the text alone is not trusted: when any job of the run ran out of time (GitHub's own
  annotation, which a step cannot suppress), the run is an `error` whatever else it says.
- If the report the run left already shows a failing screen or request, the entry is a **`fail`**: what failed before the cancel counts.
- Otherwise the entry is **`cancelled`**, with `cancelledBy`. A report that passed is not enough, because the run was cut short.
- A `cancelled` entry is shown in `rwa ledger show`, in the catalog (flag `cancelled`) and in the README table, but it does
  **not decide**: the proof before it still does.
- **Two cancelled runs in a row** after the deciding proof of an application take `verified` away ("the last 2 proofs were
  cancelled before they finished"), so cancelling every new proof cannot keep an old pass alive.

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

- A new mode of proof writes the same two files: produce a proof report in a judge job, upload it with a
  `proof-meta.json` (`scripts/api-proof/meta.mjs` shows the shape), and add the workflow name to `prove-publish.yml`.
- Do not read status from `pack.yaml` anywhere. `status`, `proof.reproduced_in_ci` and `proof.ci_run` are deprecated;
  the checker warns and ignores them. `proof.report` and `proof.board` are links to a committed showcase run.
- Tests: `test/ledger.test.ts` (publish rules, tampering, CLI), `test/pack-check.test.ts` (the ladder). Run them with
  `npm test`.

### The committed showcase report

A pack's committed report (`proof.report`) is checked against the ledger by `scripts/check-proofs.mjs`: it must show the same result as
the newest entry of the **same surface** (and the first application) that it shows. The surface is read from the environment the
run recorded (a simulator is `ios`, an emulator `android`, a browser `web`, an API report `api`), so a newer proof of another surface
never contradicts it. A line `Showcase run: <run id>` in the pack's `proof/README.md` names the run the report is a copy of. Whenever
a ledger run changes what a pack shows, update the committed report and run `rwa agents sync` in the same pull request.
