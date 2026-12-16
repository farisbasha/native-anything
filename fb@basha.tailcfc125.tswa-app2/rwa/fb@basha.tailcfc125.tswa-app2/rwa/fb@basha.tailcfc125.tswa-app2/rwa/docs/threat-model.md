# Threat model

What we defend, from whom, and what we leave to you. Four surfaces. See [SECURITY.md](../SECURITY.md) to report a problem.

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
- Planned (not built): the instruction lint that checks every command in a skill against `pack.yaml` `commands`.

## 3. CI and proofs

- Workflows use `pull_request`, read-only token permissions, and no secrets for pull request code.
- Never `pull_request_target` with a checkout of pull request code.
- Workflow runs from outside contributors need a maintainer's approval.
- Actions are pinned by commit hash; Dependabot keeps them current.
- Maintainers do not check out and run a contributor's branch on their own machines.
- Planned (not built): the separated build, judge and publish proof pipeline described in the community review.

## 4. The npm package

- Three runtime dependencies (`pixelmatch`, `pngjs`, `yaml`). A new runtime dependency needs a core maintainer's approval and a reason in the pull request.
- No install scripts. `scripts/check-package.mjs` checks the package contents in CI.
- Experimental packs are not shipped in the package.
- Releases are published by a maintainer; the aim is to publish only from a tagged workflow with provenance.

## Not defended

- A compromised maintainer account or a compromised GitHub.
- A port that detects it is under test and behaves differently. The defence is the corpus design and the wrong-verdict report path, see [docs/trust.md](trust.md).
- The iOS simulator runs as your user; a hostile port app is not sandboxed from your files.
