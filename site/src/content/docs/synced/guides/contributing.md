---
title: "Contributing"
slug: guides/contributing
editUrl: https://github.com/farisbasha/rewrite-anything/edit/main/CONTRIBUTING.md
sidebar:
  order: 2
---

Thanks for helping. rewrite-anything lets any agent port an app and then proves it still works the same. Today: React Native / Expo to SwiftUI, one verified screen at a time, plus the pack kit so anyone can add a migration. Small, evidence-backed changes are the easiest to merge.

## How the project works

[GOVERNANCE.md](https://github.com/farisbasha/rewrite-anything/blob/main/GOVERNANCE.md) (roles, decisions), [MAINTAINERS.md](https://github.com/farisbasha/rewrite-anything/blob/main/MAINTAINERS.md), [SUPPORT.md](https://github.com/farisbasha/rewrite-anything/blob/main/SUPPORT.md) (where to ask),
[rfcs/](https://github.com/farisbasha/rewrite-anything/blob/main/rfcs/README.md) (big changes), [docs/policies/judge-changes.md](https://github.com/farisbasha/rewrite-anything/blob/main/docs/policies/judge-changes.md) (anything that can flip a
verdict), [docs/policies/licensing.md](https://github.com/farisbasha/rewrite-anything/blob/main/docs/policies/licensing.md) (what is under which licence), [docs/policies/ai-contributions.md](https://github.com/farisbasha/rewrite-anything/blob/main/docs/policies/ai-contributions.md), [TRADEMARK.md](https://github.com/farisbasha/rewrite-anything/blob/main/TRADEMARK.md) (draft), [SECURITY.md](https://github.com/farisbasha/rewrite-anything/blob/main/SECURITY.md) and [CODE_OF_CONDUCT.md](https://github.com/farisbasha/rewrite-anything/blob/main/CODE_OF_CONDUCT.md).

## Which path is yours?

Agents read the same table in the root AGENTS.md; both come from `harness/contrib/types.yaml`.


| You want to | Type | Read first | Time | Needs | Talk first |
| --- | --- | --- | --- | --- | --- |
| Translate a docs page | `translation` | [translation.md](https://github.com/farisbasha/rewrite-anything/blob/main/harness/contrib/translation.md) | an hour per page | Node 20 | no |
| Add or fix one rule, mapping or checklist line in an existing pack | `pack-rule` | [pack-rule.md](https://github.com/farisbasha/rewrite-anything/blob/main/harness/contrib/pack-rule.md) | an hour, plus the proof run (`rwa prove`) that is the evidence | Node 20 | no |
| Add a migration pair (a pack) | `pack` | [pack.md](https://github.com/farisbasha/rewrite-anything/blob/main/harness/contrib/pack.md) | an afternoon to a day; about two hours with an agent for a backend pair | Node 20; for a backend pair Docker, git, curl | no |
| Write how to discover, leave or arrive at one framework (a stack playbook) | `stack` | [stack.md](https://github.com/farisbasha/rewrite-anything/blob/main/harness/contrib/stack.md) | an hour or two | Node 20 | no |
| Teach `rwa detect` a framework it does not know, or fix a wrong guess | `detector` | [detector.md](https://github.com/farisbasha/rewrite-anything/blob/main/harness/contrib/detector.md) | an hour | Node 20 | no |
| Add an API importer, database adapter or sink | `adapter` | [adapter.md](https://github.com/farisbasha/rewrite-anything/blob/main/harness/contrib/adapter.md) | an hour as a command adapter in any language | Node 20 | no |
| Change what agents are told (the kernel, a phase or mode card, a contributor card) | `harness-rule` | [harness-rule.md](https://github.com/farisbasha/rewrite-anything/blob/main/harness/contrib/harness-rule.md) | an hour, plus the eval run that shows the effect | Node 20 | **yes** |
| Add an agent eval task or a bench task | `eval-task` | [eval-task.md](https://github.com/farisbasha/rewrite-anything/blob/main/harness/contrib/eval-task.md) | half a day | Node 20 | no |
| Fix a doc, a typo or a broken link | `docs` | [docs.md](https://github.com/farisbasha/rewrite-anything/blob/main/harness/contrib/docs.md) | minutes | Node 20 | no |
| Fix a bug, a test or add a small feature | `bugfix` | [bugfix.md](https://github.com/farisbasha/rewrite-anything/blob/main/harness/contrib/bugfix.md) | about five minutes plus CI | Node 20 | for a new profile, driver or framework adapter, or anything in a judge path |
| Add a comparator or change how the judge decides | `comparator` | [comparator.md](https://github.com/farisbasha/rewrite-anything/blob/main/harness/contrib/comparator.md) | days | Node 20 | **yes** |


Small changes: [Your first pull request](#your-first-pull-request). A pack: [If you add a pack](#if-you-add-a-pack).
Profiles, drivers and framework adapters: [Packs, profiles and drivers](#packs-profiles-and-drivers).

## Setup

You need Node 20 or newer.

```sh
git clone https://github.com/farisbasha/rewrite-anything
cd rewrite-anything
npm ci
```

## Checks


One command runs the checks of your contribution type and tells you what is left:

```sh
npm run build
node dist/src/cli.js pr ready     # names the type, checks scope, runs its checks, drafts the pull request body
```

What it runs, per type:

| Type | Must pass |
| --- | --- |
| `translation` | `rwa docs check` |
| `pack-rule` | `rwa pack check packs/{name} --strict`<br>`rwa agents sync --check`<br>`rwa docs check` |
| `pack` | `rwa pack ready {name}`<br>`rwa pack check packs/{name} --strict`<br>`rwa agents sync --check`<br>`rwa docs check` |
| `stack` | `rwa docs check`<br>`node --test dist/test/stacks/playbooks.test.js` |
| `detector` | `npm run lint`<br>`npm run typecheck`<br>`npm test`<br>`UPDATE_DETECT_DOC=1 npm test -- detect` |
| `adapter` | `rwa conformance <kind> -- <command>`<br>`npm run lint`<br>`npm run typecheck`<br>`npm test` |
| `harness-rule` | `rwa agents sync`<br>`rwa agents sync --check`<br>`rwa docs check`<br>`npm test -- contrib` |
| `eval-task` | `rwa docs check`<br>`npm test` |
| `docs` | `rwa docs check`<br>`rwa agents sync --check` |
| `bugfix` | `npm run lint`<br>`npm run typecheck`<br>`npm test` |
| `comparator` | `npm run lint`<br>`npm run typecheck`<br>`npm test`<br>`rwa conformance <id> --out docs/trust`<br>`rwa selftest --compare docs/trust/selftest.json` |


Unit tests run on any OS. Features that drive the simulator (`capture`, `prove`, `seed`) need macOS, Xcode, Maestro and ffmpeg. Run `rwa doctor` to see what is missing.

## Your first pull request

This path is for small changes: about five minutes of work after `npm ci` (which takes one to two minutes). No simulator,
device or Docker needed. Adding a pack is a different path: see [If you add a pack](#if-you-add-a-pack).

1. Pick an issue: [good first issues](https://github.com/farisbasha/rewrite-anything/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22)
   (or [help wanted](https://github.com/farisbasha/rewrite-anything/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22)).
   Comment "I'll take this" so two people do not do the same one. No need to wait for an answer on the small ones.
2. Fork, clone your fork, branch, and install:
   ```sh
   git clone https://github.com/<you>/rewrite-anything && cd rewrite-anything
   git switch -c my-change
   npm ci
   ```
3. Make the change. Each good first issue names the files and has an acceptance list.
4. Run only the tests you touched (nine seconds for one file), then the cheap global checks:
   ```sh
   npm test -- inventory         # builds, then runs test files whose path contains "inventory"
   npm run lint && npm run typecheck
   node dist/src/cli.js docs check   # if you edited Markdown
   ```
   CI runs the full suite (`npm test`, about two minutes) on your pull request, so you do not have to.
5. Add a changelog fragment `changes/<slug>.md` (see [changes/README.md](https://github.com/farisbasha/rewrite-anything/blob/main/changes/README.md)), or write `no-changelog: <reason>` in the pull request.
6. Push and open the pull request. The first pull request from a new contributor waits for a maintainer to approve the CI run; that is normal.
   Plain imperative commit message. One logical change.

If a step does not work as written, that is a bug in this page: open an issue or fix it in your pull request.

## What "green" means

CI shows many jobs, but only one is required: **`ci-ok`**. It waits for the others, so a renamed or added job never changes what
you have to watch. A pull request merges when `ci-ok` is green and a maintainer approves. The first pull request of a new
contributor waits for a maintainer to approve the CI run; that is normal. `npm run lint` alone takes about two minutes on a
laptop, `npm test` about two, and a full CI round about five.

## If you add a pack

A pack is data (Markdown, a manifest, snippets); no engine code. Steps: [docs/packs/WRITING-A-PACK.md](/rewrite-anything/packs/writing-a-pack/)
and, for a backend pair, [Add another pair](https://github.com/farisbasha/rewrite-anything/blob/main/docs/api-proofs.md#add-another-pair) (eight commands, including `rwa new proof`).

The checks a pack pull request must pass, all run for you by one command, `rwa pack ready <pack-id>`:

```sh
node dist/src/cli.js pack ready <pack-id>   # checker + stale generated files + proof folder contract + changelog fragment
node dist/src/cli.js agents sync            # regenerate plugins/ and llms-full.txt, then commit what it wrote (CI fails if you forget)
node dist/src/cli.js pack check --all       # every pack in packs/
node scripts/api-proof/check.mjs            # backend packs: proof folders follow the contract
node dist/src/cli.js report validate <examples/.../proof-report.v0.json>   # the report your pack links
node dist/src/cli.js docs check             # links and paths in Markdown
npm run lint && npm run typecheck && npm test
```

Open the pull request with the pack template: add `?template=pack.md` to the pull request URL. Add a changelog fragment
`changes/pack-<id>.md`.

**Who runs the hosted proof?** You cannot start workflows from a fork. Run the proof on your machine, commit the report,
and ask in the pull request; a maintainer reads `rig/` and `port/` and adds the label `run-proof`, which runs the hosted proof
([details](https://github.com/farisbasha/rewrite-anything/blob/main/docs/api-proofs.md#who-runs-the-hosted-proof)). The hosted run never blocks the merge. The pack stays `experimental` until a
proof run from `main` is attested in the ledger; that is normal, not a failure. Evidence for every mapping file is a
warning in `pack check`, but reviewers treat it as required.

## Packs, profiles and drivers

Three kinds of contribution, from easiest to hardest:

| Kind | What it is | Where | Review |
| --- | --- | --- | --- |
| **Pack** | Knowledge for one pair (from, to): mappings, checklists, a skill for agents. Data only. | `packs/<from>-to-<to>/` | Light: read every file, run `rwa pack check`. |
| **Profile** | How the engine builds, runs and reads one framework. Code. | `src/modes/<mode>/profiles/<framework>/` | Full code review and tests. |
| **Framework adapter** | How `rwa assess` / `rwa routes` read one web framework (routes, APIs, server code). Read-only code. | `src/core/frameworks/<id>.ts` | Full code review; conformance tests run for you. Guide: [docs/assess-frameworks.md](https://github.com/farisbasha/rewrite-anything/blob/main/docs/assess-frameworks.md). |
| **Driver** | How the engine drives one platform (simulator, emulator, HTTP). Code. | `src/modes/<mode>/drivers/<platform>/` | Full code review and tests. |

Most new migrations need only a pack. Start with [docs/packs/WRITING-A-PACK.md](/rewrite-anything/packs/writing-a-pack/)
and [docs/packs/STYLE.md](/rewrite-anything/packs/style-guide/). `rwa new pack <from>-to-<to>` scaffolds the folder;
`rwa new profile <framework>` scaffolds a profile.

**We never run contributed code on maintainer machines.** `rwa pack check` only reads files. A pack
is judged on what it says, and on a proof report reproduced in this project's own CI on a reference
app that the project owns. If your pack needs a build script or a seed hook, declare it under
`commands` in `pack.yaml` so reviewers can read it; it is never run for you.

### Reviewing a pack

Maintainers and co-reviewers tick these before merging:

- [ ] `rwa pack check --all` is green in CI and the catalog builds.
- [ ] I read `SKILL.md`, `AGENTS.md` and every command in `pack.yaml` `commands`: nothing asks an agent to download and run unknown code, read secrets, or touch files outside the project.
- [ ] Every mapping has evidence I opened (a proof run, a sample port or an upstream doc).
- [ ] The sample licence is permissive and matches the licence file kept in the pack's `examples/` folder; no third-party logos or private screenshots.
- [ ] The status is honest: `experimental` unless the proof was reproduced in this repository's CI.
- [ ] The maintainer is reachable (a GitHub handle that will answer when a new version breaks the pack).
- [ ] The text follows the voice rules; the pack is small (under 1 MB).

Packs at `experimental` are not shipped in the npm package; they live in this repository and are
listed in [PACKS.md](https://github.com/farisbasha/rewrite-anything/blob/main/PACKS.md).

## Layout

| Path | What it holds |
| --- | --- |
| `src/cli.ts` | Command-line entry. |
| `src/core/` | Engine-neutral parts: config, scoring, run records, report, schemas (`schema/`), pack tools (`packs/`). |
| `src/modes/app/` | App mode: proof run, comparators (pixel, element frames), drivers (`drivers/ios/`), profiles (`profiles/rn-expo/`, `profiles/swiftui/`). |
| `packs/` | Community packs. `packs/expo-to-swiftui/` is the gold pack to copy. |
| `templates/` | What `rwa new pack` and `rwa new profile` copy. |
| `docs/packs/` | Pack style guide and the step-by-step guide. |
| `src/core/frameworks/` | Framework adapters: static route discovery for `rwa routes` and `rwa assess` (Next.js, React web). How to add one: [docs/assess-frameworks.md](https://github.com/farisbasha/rewrite-anything/blob/main/docs/assess-frameworks.md). |
| `src/modes/api/{corpus,db,sinks}/registry.ts` | API-mode registries: one line adds a corpus importer, database adapter or sink. Guide: [docs/contributing/adapters.md](https://github.com/farisbasha/rewrite-anything/blob/main/docs/contributing/adapters.md). |
| `examples/adapters/` | Tiny command adapters (importer, database adapter, sink), MIT, proven by `rwa conformance`. |
| `PACKS.md` | Short page about packs. The catalog itself is generated (`rwa pack catalog`), never committed. |
| `examples/streakly-swiftui/` | Sample port with its proof results. |
| `test/` | Unit tests, fixtures and expected trees (`test/expected/`). |

## Rules per contribution type

Each type has a short card with the rules its pull request is reviewed against (the same cards your agent reads):
`harness/contrib/<type>.md`, listed in the table above, plus [`harness/contrib/pull-request.md`](https://github.com/farisbasha/rewrite-anything/blob/main/harness/contrib/pull-request.md)
for every type. Two that come up often:

- A new native-module mapping is an entry in `MODULE_TABLE` in `src/modes/app/profiles/rn-expo/inventory/modules.ts`
  (package name, effort, the SwiftUI or iOS counterpart, a note) with a test: a `bugfix` change.
- A layout rule or default threshold changes only with a proof run before and after, numbers in the pull request.
  Thresholds are a judge change: [docs/policies/judge-changes.md](https://github.com/farisbasha/rewrite-anything/blob/main/docs/policies/judge-changes.md).

## Screenshots

Never commit screenshots or recordings of private apps. Use the sample app or an app you own and may publish.

## Commits and pull requests

- Changelog: add one file `changes/<slug>.md` instead of editing `CHANGELOG.md` (see [changes/README.md](https://github.com/farisbasha/rewrite-anything/blob/main/changes/README.md)). Nothing to say: write `no-changelog: <reason>` in the description.
- Plain imperative commit messages, for example `Fix element frame offset in safe area`.
- One logical change per pull request.
- Fill in the pull request template.
