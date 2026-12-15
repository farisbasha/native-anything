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

## Setup

You need Node 20 or newer.

```sh
git clone https://github.com/farisbasha/rewrite-anything
cd rewrite-anything
npm ci
```

## Checks

```sh
npm run lint        # biome
npm run typecheck   # tsc --noEmit
npm test            # builds, then runs node --test
node dist/src/cli.js pack check --all      # every pack in packs/
node dist/src/cli.js pack catalog > /dev/null  # the catalog builds (generated, not committed)
```

Unit tests run on any OS. Features that drive the simulator (`capture`, `parity`, `seed`) need macOS, Xcode, Maestro and ffmpeg. Run `rwa doctor` to see what is missing.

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
is judged on what it says, and on a parity report reproduced in this project's own CI on a reference
app that the project owns. If your pack needs a build script or a seed hook, declare it under
`commands` in `pack.yaml` so reviewers can read it; it is never run for you.

### Reviewing a pack

Maintainers and co-reviewers tick these before merging:

- [ ] `rwa pack check --all` is green in CI and the catalog builds.
- [ ] I read `SKILL.md`, `AGENTS.md` and every command in `pack.yaml` `commands`: nothing asks an agent to download and run unknown code, read secrets, or touch files outside the project.
- [ ] Every mapping has evidence I opened (a parity run, a sample port or an upstream doc).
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
| `src/modes/app/` | App mode: parity run, comparators (pixel, element frames), drivers (`drivers/ios/`), profiles (`profiles/rn-expo/`, `profiles/swiftui/`). |
| `packs/` | Community packs. `packs/expo-to-swiftui/` is the gold pack to copy. |
| `templates/` | What `rwa new pack` and `rwa new profile` copy. |
| `docs/packs/` | Pack style guide and the step-by-step guide. |
| `src/core/frameworks/` | Framework adapters: static route discovery for `rwa routes` and `rwa assess` (Next.js, React web). How to add one: [docs/assess-frameworks.md](https://github.com/farisbasha/rewrite-anything/blob/main/docs/assess-frameworks.md). |
| `PACKS.md` | Short page about packs. The catalog itself is generated (`rwa pack catalog`), never committed. |
| `examples/streakly-swiftui/` | Sample port with its parity results. |
| `test/` | Unit tests, fixtures and expected trees (`test/expected/`). |

## Add a native-module mapping

1. Open `src/modes/app/profiles/rn-expo/inventory/modules.ts`.
2. Add an entry to `MODULE_TABLE` with the package name (a trailing `*` matches a prefix), an effort (`drop`, `easy`, `medium`, `hard`), the SwiftUI or iOS counterpart, and a short note on what to watch for.
3. Add or extend a test in `test/` and run `npm test`.

## Add an RN to SwiftUI layout rule

Rules live in `packs/expo-to-swiftui/mappings/`, with code in `packs/expo-to-swiftui/snippets/`.

Every rule needs evidence: a parity run before the rule (the mismatch) and after it (the match), with the numbers in the pull request. A rule without numbers will not be merged. Use the "New RN to SwiftUI rule" issue form to discuss it first.

## Parity thresholds

Do not change parity thresholds without evidence. Show runs that justify the new value and say which screens move.

## Screenshots

Never commit screenshots or recordings of private apps. Use the sample app or an app you own and may publish.

## Commits and pull requests

- Changelog: add one file `changes/<slug>.md` instead of editing `CHANGELOG.md` (see [changes/README.md](https://github.com/farisbasha/rewrite-anything/blob/main/changes/README.md)). Nothing to say: write `no-changelog: <reason>` in the description.
- Plain imperative commit messages, for example `Fix element frame offset in safe area`.
- One logical change per pull request.
- Fill in the pull request template.
