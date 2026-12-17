# Threat model

What we defend, from whom, and what we leave to you. Five surfaces. See [SECURITY.md](../SECURITY.md) to report a problem.

## 0. The agent doing a migration

The coding agent is not trusted: it can be wrong, and it can try to make a check pass instead of making the port
right. Each guard sits in one of three tiers ([docs/harness.md](harness.md#how-strong-each-guardrail-is)).

| Tier | Guard | Holds against |
| --- | --- | --- |
| Instructed | The kernel rules (`harness/kernel.md`) and the phase cards: never edit the original, never loosen the judge, prove every unit. Optional Claude Code deny rules (`rwa init --guard`) for the original, `judge.lock` and the journal | An agent that follows instructions. Ignoring them is possible; the tiers below catch the effect |
| Tamper-evident (your machine) | `rwa prove` refuses a changed original (`original-changed`) or a judge config that differs from `judge.lock` (`judge-config-changed`); only a PASS run record marks a unit passed; the journal is hash-chained and `state.json` is rebuilt from it; `rwa signoff` re-runs every unit fresh and, in API mode, replays held-out probes from a seed drawn at sign-off; relocks, waivers and approvals by `auto` are printed in the hand-over | The ordinary cases: an edited threshold, a skipped proof, a hand-edited state file, a corpus answered from memory. Not a determined agent: it has the same file access as `rwa` and can rewrite the journal from the start. The committed journal head and the fresh re-run make that visible, not impossible |
| Attested (CI) | The proof runs in CI ([templates/migration/prove.yml](../templates/migration/prove.yml) for your repository; this project's proof workflows for its packs): the port is built from the pull request, the judge, its config, `judge.lock`, the plan and the original come from the base commit; this project's ledger entries carry a GitHub attestation | Changes to the judge or to `rwa` in the pull request: they have no effect on the verdict |

Not defended in any tier: a port that detects it is under test (see below).

## 1. The CLI on a user's machine

| Risk | Rule |
| --- | --- |
| The config names shell commands (`build`, `seed`, database `command` kind). | They are run only as written, only when you run the matching command. Treat a config like code. The CLI never downloads and runs anything on its own. |
| A report, a pack or a corpus file is untrusted data. | They are parsed and validated (JSON Schema, `rwa pack check`), never executed. |
| Listeners (SMTP and HTTP sinks). | Bind to `127.0.0.1` by default. |
| API mode writes to a database. | It does not: the read-only guard rejects anything that is not a read. |
| Credentials in requests. | Redacted before anything is written to `exchanges/*.jsonl` and reports. |

## 2. Packs and agent instructions

A pack is data, but the data tells an agent what to do with your credentials and files.

- `rwa pack check` reads files only. It checks the schema, links, style, licence and that declared commands exist.
- Reviewers read `SKILL.md`, `AGENTS.md` and every `commands` entry before a pack merges (see CONTRIBUTING).
- Packs hold knowledge, not code: scripts live only in `snippets/` and `examples/`.
- External packs are not reviewed by the project. Read before you install.
- `rwa rules lint` (in CI) refuses rule files that name an `rwa` command that does not exist (`undeclared-command`). Planned: checking every shell command in a skill against `pack.yaml` `commands`.

## 3. CI and proofs

- Workflows use `pull_request`, read-only token permissions, and no secrets for pull request code.
- No workflow uses `pull_request_target` (a test enforces it). Pull request automation that needs a write token is split: an unprivileged `pull_request` recorder uploads the pull request number, and a `workflow_run` workflow runs default-branch code, checks that number against the run's head commit through the API and treats it as untrusted ([CI](ci.md#pull-request-workflows-the-recorder-split)).
- A `run-proof` label starts a hosted proof only when the person who added it has write, maintain or admin access and that same person triggered the recorded event; the label is removed before the proof starts, so newer commits need a new look.
- Workflow runs from outside contributors need a maintainer's approval.
- Actions are pinned by commit hash; Dependabot keeps them current. Dependabot alerts in frozen fixtures (`evals/**`, `examples/**`, `packs/**/examples/**`, `test/fixtures/**`: pinned old versions that proofs and evals depend on, never deployed or installed by users) are dismissed with that reason, so the banner after a push is about real code only; an alert anywhere else (`package.json`, `site/`, workflows) is fixed.
- Maintainers do not check out and run a contributor's branch on their own machines.
- Jobs that can check out another ref (a pull request's judge or port, in `api-proof.yml`, `web-proof.yml`, `pr-evidence.yml`) use no dependency cache and no cache save, and install with `npm ci --ignore-scripts`: they can run in the default branch's cache scope, so a pull request's install must not be able to poison a cache that later trusted runs restore (a test enforces it). `rwa` has no dependency that needs install scripts. The one exception is the port build cache of `api-proof.yml` (`buildCache`): `build-port` only restores it, and the `port-cache` job that saves it checks out the dispatched commit alone and is skipped whenever the port or the judge comes from another ref (a test enforces both). Trusted default-branch-only jobs (`ci.yml`, `prove-publish.yml`) keep `cache: npm`; `pull_request` runs write only to their own pull request's cache scope.
- Proof workflows run the judge and upload the report as data; a separate publish workflow (`prove-publish.yml`) is the only writer of the proof ledger, checks the judge commit is on the default branch, and attests each report ([proof ledger](proof-ledger.md)).

## 4. The npm package

- Three runtime dependencies (`pixelmatch`, `pngjs`, `yaml`). A new runtime dependency needs a core maintainer's approval and a reason in the pull request.
- No install scripts. `scripts/check-package.mjs` checks the package contents in CI.
- Experimental packs are not shipped in the package.
- Releases are published by a maintainer; the aim is to publish only from a tagged workflow with provenance.

## Not defended

- A compromised maintainer account or a compromised GitHub.
- A port that detects it is under test and behaves differently. The defence is the corpus design and the wrong-verdict report path, see [docs/trust.md](trust.md).
- The iOS simulator runs as your user; a hostile port app is not sandboxed from your files.
