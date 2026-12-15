---
title: "Writing a pack"
slug: packs/writing-a-pack
editUrl: https://github.com/farisbasha/rewrite-anything/edit/main/docs/packs/WRITING-A-PACK.md
sidebar:
  order: 2
---

A pack teaches an agent to port one pair, for example Vue to React or Laravel to Express. It is data
only: Markdown, a manifest and a few snippets. You do not touch the engine. Read
[STYLE.md](/rewrite-anything/packs/style-guide/) first (five minutes), then follow these steps. The gold pack to copy is
[`packs/expo-to-swiftui`](https://github.com/farisbasha/rewrite-anything/tree/main/packs/expo-to-swiftui).

Never fear the checker: `rwa pack check` runs on your machine and in CI, reads files and nothing
else, and tells you what to fix. Nothing in your pack is ever executed by the project.

## 1. Check the pair is not taken

Look at [PACKS.md](https://github.com/farisbasha/rewrite-anything/blob/main/PACKS.md), the folders in [packs/](https://github.com/farisbasha/rewrite-anything/tree/main/packs) and the open issues labelled `pack:new`. If someone has the pair,
offer to co-maintain. If you only want one, open a "Request a migration" issue.

## 2. Scaffold

```sh
git clone https://github.com/farisbasha/rewrite-anything && cd rewrite-anything
npm ci && npm run build
node dist/src/cli.js new pack vue-to-react --maintainer your-github-handle
```

Use `--mode api` for a backend pair. You get `packs/vue-to-react/` with every file the checker wants
and a `TODO(pack)` wherever you must write something. Run the checker now and often:

```sh
node dist/src/cli.js pack check packs/vue-to-react
```

A fresh scaffold passes as `experimental` with warnings. Each warning is a to-do.

## 3. Fill `pack.yaml`

Copy the shape of the gold pack's [`pack.yaml`](https://github.com/farisbasha/rewrite-anything/blob/main/packs/expo-to-swiftui/pack.yaml).

- `from` and `to`: framework names and the exact versions you tested (`tested_versions`).
- `maintainers`: your GitHub handle. You are the person we ask when a new version breaks the pack.
- `examples.licence` and `examples.source`: see step 6.
- `commands`: every shell command your skill tells an agent to run. Readers audit this list.
- Leave `status: experimental`. You earn the other levels, you do not claim them.

## 4. Write the mappings

A mapping says: when the source looks like this, write the target like that, and why.

1. Start from the gold pack's [layout-rules.md](https://github.com/farisbasha/rewrite-anything/blob/main/packs/expo-to-swiftui/mappings/layout-rules.md):
   a table per area (source, target, why).
2. Put the pitfall in the "why" column. An agent can look up the syntax; it cannot guess the trap.
3. For every mapping file, add a row to `mappings/README.md` with at least one evidence link: a
   parity run, a sample port in this repository, or an upstream doc. No evidence, no mapping.
4. Mark measured numbers **calibrated** and name the versions.

## 5. Write the skill and the checklists

- `SKILL.md`: front matter (`name: rewrite-anything-<id>`, a description that says "Use when ..."),
  then guardrails and a numbered method. Copy the gold pack's structure: inventory, build the
  original once, scaffold the new app, port one unit, run the check loop, report.
- `AGENTS.md`: ten lines people paste into their own agent file.
- `checklists/`: pre-port, per-unit, done-when. One tickable line each.
- `snippets/`: helper code the agent copies (optional, apps only). Scripts may only live here and in
  `examples/`.

## 6. Add the example and its licence

Use this project's reference app, or third-party code with a permissive licence (MIT, Apache-2.0,
BSD, ISC, CC0, CC-BY). No copyleft. Write the licence in `examples/LICENSE.md`, set `examples.licence`
and `examples.source` in `pack.yaml`, and read the terms of fonts, images and brand assets
separately. Keep the pack under 1 MB: link the sample (URL and commit) instead of copying big trees.
No third-party logos.

## 7. Prove it (when you can)

The gold pack's proof is a parity report ([schema v0](https://github.com/farisbasha/rewrite-anything/blob/main/src/core/schema/parity-report.v0.json))
produced by running the port. Put your report in `proof/`, link it in `pack.yaml`
(`proof.report`) and check it with `rwa report validate <file>`.

A report you uploaded makes the pack `experimental` at best: a JSON file can be faked. To reach
`verified`, a maintainer reproduces the proof on this project's own reference app in CI and adds the
run link (`proof.ci_run`, `reproduced_in_ci: true`). Until then the checker counts your pack as
`experimental` and says why. That is normal and not a failure.

## 8. Open the pull request

```sh
node dist/src/cli.js pack check --all
node dist/src/cli.js pack catalog        # prints the catalog (generated, never committed)
npm run lint && npm test
```

Fill in the pull request template. CI runs the same checks and builds the catalog. A maintainer
reads every file in the pack, because a skill instructs an agent that runs on someone's machine.
The review list is in [CONTRIBUTING.md](/rewrite-anything/guides/contributing/#reviewing-a-pack).

## What the checker looks at

| Area | Rule | Level |
| --- | --- | --- |
| Manifest | Valid against `pack.v0.json`; `id` equals the folder name | error |
| Files | `SKILL.md` (with front matter), `AGENTS.md`, `mappings/`, `checklists/`, `examples/LICENSE*`, `proof/` | error |
| Links | Relative links resolve and stay inside the repository; URLs are well-formed | error |
| Safety | No symbolic links, no scripts outside `snippets/` and `examples/`, no copyleft sample, 5 MB cap | error |
| Evidence | Every mapping file has an evidence link in `mappings/README.md` | warning (blocks `verified`) |
| Style | One `#` heading, no skipped levels, no em dashes, emoji, hype words or exclamation marks | warning |
| TODOs | `TODO(pack)` markers left | warning (blocks `verified`) |
| Status | A claim of `verified` or `stable` that the files do not back up is counted at the lower status | warning; `--strict` fails |

## New framework, not just a new pair?

If the source framework is not supported by the engine yet (it cannot be built, run or read), a pack
alone is not enough: it also needs a profile, which is code. Run `rwa new profile <framework>` and
read the README it generates, then open an issue before you start so we can agree on the shape.
