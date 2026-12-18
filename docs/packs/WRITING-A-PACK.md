# Writing a pack

A pack teaches an agent to port one pair, for example Vue to React or Laravel to Express. It is data
only: Markdown, a manifest and a few snippets. You do not touch the engine. Read
[STYLE.md](STYLE.md) first (five minutes), then follow these steps. There is one gold pack per mode; copy the one
that matches yours:

| Mode | Gold pack | Its proof |
| --- | --- | --- |
| App (screens, `--mode app`, the default) | [`packs/expo-to-swiftui`](../../packs/expo-to-swiftui) | a proof report on the Streakly sample |
| Backend (endpoints, `--mode api`) | [`packs/express-to-fastify`](../../packs/express-to-fastify) | [`examples/api-express-to-fastify`](../../examples/api-express-to-fastify), reproduced in hosted CI |

A backend pair also needs a proof folder: after step 2 run `rwa new proof <pack-id>` and follow
[Add another pair](../api-proofs.md#add-another-pair), which is the eight-command version of this page for backends.

**With a coding agent?** The same path is written as cards an agent follows step by step ([tested by a fresh agent](../trust/outsider-test-pack.md)): start at
[`harness/contrib/pack.md`](../../harness/contrib/pack.md), which lists the step cards in order (choose the original,
pre-register, port with a log, prove, when a proof fails, submit) and one card per proof kind (api, web, app). AGENTS.md,
CLAUDE.md and the Cursor and Copilot files all point there.

## The definition of done

A new pack is ready for review when `rwa pack done <id>` is green; `rwa pr ready` blocks on the same lines for a pack
that has no proof report on main (a pull request with only the pre-registration is held to that part, a bare scaffold to
none of it):

| Line | What it needs | Card |
| --- | --- | --- |
| status | no `status` in `pack.yaml` (the ledger decides it) | `pack.md` 04 |
| evidence | every mapping file has an evidence link; no `TODO(pack)` left | `pack.md` 03 |
| pre-registration | `proof/PREREG.md`: application URL, full commit, permissive licence, at least 3 states or requests, criteria, what is not compared | `pack/1-original.md`, `pack/2-prereg.md` |
| order | PREREG.md complete and committed before the first port file; after that only "Amendments" may change | `pack/2-prereg.md` |
| port log | `proof/PORT-LOG.md`: what you read, at least 3 log entries, the rule ids they became (each must exist) | `pack/3-port.md` |
| report | a local proof report linked as `proof.report`, valid schema v0; for api the noise floor is measured | `pack/4-prove.md` |
| defects | `proof/DEFECTS.md`: at least 3 planted defects, each `caught` or `missed` with the reason | `pack/4-prove.md` |
| not covered | `proof/README.md` "## Not covered" lists at least one thing | `pack/6-submit.md` |

`rwa new pack` writes the three proof notes with `TODO(pack)` markers. A pack with several applications keeps them per
application (`proof/<app>/` or `examples/<app>/`). Order that saves hours: rebase on `main` before the final proof run, and run the planted defects last, once the port is
final. A red proof result does not block: an honest
failing report is a valid pull request (card `pack/5-fails.md`).

Never fear the checker: `rwa pack check` runs on your machine and in CI, reads files and nothing
else, and tells you what to fix. Nothing in your pack is ever executed by the project.

## 1. Check the pair is not taken

Pick a pair from the wanted catalogue (next paragraph) or an issue labelled `pack:new`. Look at
[PACKS.md](../../PACKS.md), the folders in [packs/](../../packs) and the open issues labelled `pack:new`. If someone has the pair,
offer to co-maintain. If you only want one, open a "Request a migration" issue.

Looking for a pair to build? [`packs/wanted.yaml`](../../packs/wanted.yaml) lists the ones nobody has built yet (`rwa wanted`,
filters `--category`, `--difficulty`, `--proof`, `--status`). New here? Start with a starter pair (label `wanted:starter`,
list in [`scripts/wanted/starters.txt`](../../scripts/wanted/starters.txt)). Claim one on its `pack-wanted` issue first
([how claims work](../../CONTRIBUTING.md#claim-a-wanted-migration)).

## 2. Scaffold

```sh
git clone https://github.com/farisbasha/rewrite-anything && cd rewrite-anything
npm ci && npm run build
node dist/src/cli.js new pack vue-to-react --maintainer your-github-handle
```

Use `--mode api` for a backend pair. With an id from the wanted catalogue, `rwa new pack <id>` fills in what the entry
knows (product names, framework ids, mode, the web driver, the sample application and its licence) and prints the card
to follow first. You get `packs/vue-to-react/` with every file the checker wants
and a `TODO(pack)` wherever you must write something. Run the checker now and often:

```sh
node dist/src/cli.js pack ready vue-to-react     # the checker plus everything else a pull request needs, with the fix for each item
node dist/src/cli.js pack check packs/vue-to-react   # only the checker
```

A fresh scaffold passes as `experimental` with warnings. Each warning is a to-do.

## 3. Fill `pack.yaml`

Copy the shape of the gold pack's [`pack.yaml`](../../packs/expo-to-swiftui/pack.yaml).

- `from` and `to`: framework names and the exact versions you tested (`tested_versions`).
- `maintainers`: your GitHub handle. You are the person we ask when a new version breaks the pack.
- `examples.licence` and `examples.source`: see step 6.
- `commands`: every shell command your skill tells an agent to run. Readers audit this list. A backend pack lists
  `prove api` (the scaffold already does).
- `proof.report` and `proof.board` (backend packs): paths to the committed run in `examples/api-<id>/results/`, added once you have a
  green run. They are not a claim; the status comes from the ledger.
- Do not add a `status`. It is computed from the [proof ledger](../proof-ledger.md); you earn the levels, you do not claim them.

## 4. Write the mappings

A mapping says: when the source looks like this, write the target like that, and why.

1. Start from the gold pack's [layout-rules.md](../../packs/expo-to-swiftui/mappings/layout-rules.md):
   a table per area (source, target, why).
2. Put the pitfall in the "why" column. An agent can look up the syntax; it cannot guess the trap.
3. For every mapping file, add a row to `mappings/README.md` with at least one evidence link: a
   proof run, a sample port in this repository, or an upstream doc. No evidence, no mapping.
4. Mark measured numbers **calibrated** and name the versions.
5. Keep the rule format the scaffold wrote: every mapping and checklist file starts with front matter (`when`, `level`,
   `check`, `evidence`), a mapping table has an `id` column (`routing.01`) and a checklist line starts with its id
   (`pre-port.01`). Replace the `evidence:` TODO with a path or URL. Ids are never reused; the format is in
   [docs/rules/STYLE.md](../rules/STYLE.md).

## 5. Write the skill and the checklists

- `SKILL.md`: front matter (`name: rewrite-anything-<id>`, a description that says "Use when ..."),
  then guardrails and a numbered method. Copy the gold pack's structure: inventory, build the
  original once, scaffold the new app, port one unit, run the check loop, report.
  End it with the "Rules in this pack" table the scaffold wrote: one row per rule file, with its phases, areas, rule
  id prefix and the number of rules.
- No `AGENTS.md` snippet: `rwa init` writes the kernel into the user's agent file, and `rwa next` brings the
  pack's rules when a step needs them. Snippets in older packs are deprecated and still accepted until the next
  release.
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

The gold pack's proof is a proof report ([schema v0](../../src/core/schema/proof-report.v0.json))
produced by running the port. Put your report in `proof/`, link it in `pack.yaml`
(`proof.report`) and check it with `rwa report validate <file>`.

A report you uploaded makes the pack `experimental` at best: a JSON file can be faked. To reach
`verified`, a maintainer runs the proof on this project's own workflow, which judges your port with the project's
configuration and writes an attested entry to the [proof ledger](../proof-ledger.md). You do not edit anything
for that: no status, no run link. Until then the checker counts your pack as `experimental` and says why. That is
normal and not a failure.

When the two stacks differ in a way no faithful port can remove (a framework header the target always sends, a text
engine that measures glyphs differently), do not hide it and do not copy the old behaviour by hand. Write it up in
`proof/README.md` as a section headed `## Known difference: <what>`, with the measurement, the source of the
difference and the issue that tracks it. The site shows the heading and its first paragraph on the pack's page under
"Known gaps". The judge still counts the difference, so the pack stays `experimental` while it fails.

## 8. Open the pull request

```sh
node dist/src/cli.js pack ready vue-to-react   # lists what is left, with the command for each item
node dist/src/cli.js agents sync               # regenerates plugins/, the marketplace and llms-full.txt from your pack
node dist/src/cli.js pack check --all
node dist/src/cli.js pack catalog              # prints the catalog (generated, never committed)
npm run lint && npm test                       # lint alone takes about two minutes on a laptop
node dist/src/cli.js docs check
```

**Run `agents sync` and commit what it writes.** A new or changed pack changes generated files
(`plugins/rewrite-anything/skills/<pack>/`, `llms-full.txt`); CI fails three tests ("plugin, marketplace and
llms-full.txt are up to date", "every skill has front matter", "llms-full.txt carries every pack skill") when they are
stale. `rwa pack check` prints a note and `rwa pack ready` a red line when this is due.

Add a changelog fragment (`changes/pack-<id>.md`, see [changes/README.md](../../changes/README.md)).
Fill in the pull request template (open the pull request with `?template=pack.md` added to the URL). CI runs the same checks and builds the catalog. A maintainer
reads every file in the pack, because a skill instructs an agent that runs on someone's machine.
The review list is in [CONTRIBUTING.md](../../CONTRIBUTING.md#reviewing-a-pack). Which checks must pass
before a merge is in [CONTRIBUTING.md](../../CONTRIBUTING.md#if-you-add-a-pack).

## What the checker looks at

| Area | Rule | Level |
| --- | --- | --- |
| Manifest | Valid against `pack.v0.json`; `id` equals the folder name | error |
| Files | `SKILL.md` (with front matter), `mappings/`, `checklists/`, `examples/LICENSE*`, `proof/` | error |
| Links | Relative links resolve and stay inside the repository; URLs are well-formed | error |
| Safety | No symbolic links, no scripts outside `snippets/` and `examples/`, no copyleft sample, 5 MB cap | error |
| Evidence | Every mapping file has an evidence link in `mappings/README.md` | warning (blocks `verified`) |
| Style | One `#` heading, no skipped levels, no em dashes, emoji, hype words or exclamation marks | warning |
| TODOs | `TODO(pack)` markers left | warning (blocks `verified`) |
| Generated files | `plugins/` skills and `llms-full.txt` match the packs (`rwa agents sync`) | CI error; `pack check` notes it, `pack ready` lists it |
| Status | A claim of `verified` or `stable` that the files do not back up is counted at the lower status | warning; `--strict` fails |

## New framework, not just a new pair?

If the source framework is not supported by the engine yet (it cannot be built, run or read), a pack
alone is not enough: it also needs a profile, which is code. Run `rwa new profile <framework>` and
read the README it generates, then open an issue before you start so we can agree on the shape.
