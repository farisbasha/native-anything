# Contributing with a coding agent

rewrite-anything expects many pull requests to be written by coding agents. The contributor harness tells an agent
what kind of change it is making, which files it may touch, which checks must pass and how to write the pull request.
People get the same rules from [CONTRIBUTING.md](../../CONTRIBUTING.md).

## How it fits together

| File | What it is |
| --- | --- |
| [`harness/contrib/types.yaml`](../../harness/contrib/types.yaml) | The single source: one entry per contribution type (paths, scaffold, guide, must-pass commands, pull request template, changelog, talk first) and the never-list (judge paths, workflows, release files, proof results) |
| [`harness/contrib/kernel.md`](../../harness/contrib/kernel.md) | The contributor kernel, rules C1 to C11, always loaded |
| `harness/contrib/<type>.md` and [`harness/contrib/pull-request.md`](../../harness/contrib/pull-request.md) | One card per type (under 60 lines; steps understand, choose, scaffold, implement, prove, submit) and one for writing the pull request, in the harness rule format. A type may list more cards (`cards:` in types.yaml): the pack path has one card per step in `harness/contrib/pack/` and one per proof kind (`pack-api.md`, `pack-web.md`, `pack-app.md`, ids `contrib.pack-api.NN`) |
| [AGENTS.md](../../AGENTS.md), [CLAUDE.md](../../CLAUDE.md), `.cursor/rules/contributing.mdc`, [`.github/copilot-instructions.md`](../../.github/copilot-instructions.md) | Generated: the kernel and the type table, for each agent's entry point |
| Marked blocks in CONTRIBUTING.md, the pull request templates, `.github/labeler.yml`, `.github/labels.yml` | Generated: the type table, the checks, the checklist per template, a `contrib:<type>` label per type |

`rwa agents sync` writes every generated file; CI runs `rwa agents sync --check`, so a hand edit or a stale file fails
the build. Edit the source and sync.

## `rwa pr ready`

The one command a contributor's agent has to remember. In a checkout (after `npm run build`):

```sh
node dist/src/cli.js pr ready                       # compare with origin/main, run the checks
node dist/src/cli.js pr ready --no-run              # scope and checklist only, no commands
node dist/src/cli.js pr ready --type comparator     # name the type yourself
node dist/src/cli.js pr ready --no-changelog "tests only"
```

It:

1. Reads the changed files (committed on the branch since `--base`, default `origin/main`, plus uncommitted ones).
2. Names the type: the first type in `types.yaml` whose paths cover every changed file. A type allowed by a never-list
   entry the change touches wins (a change to `src/core/scoring.ts` and its test is a `comparator` change). When no type
   covers everything, the type covering the most files is used and the rest is reported.
3. Prints every file outside the type as `out-of-scope: <reason>  <file>` with what to do instead. Never-list paths are
   always out of scope unless the type is allowed (`judge path` only for `comparator`). A second pack in one branch is
   out of scope too.
4. Checks the generated files and the changelog fragment.
5. Looks at the branch: it says how many commits it is behind `origin/main` (rebase, CI judges your change merged with
   main), and when a file that feeds the brand posters changed (the paths of `.github/workflows/brand.yml`) it runs the
   poster check CI runs (`node brand/build.mjs --check`, needs `npm ci` in `brand/`, no Chrome). A stale poster blocks.
6. Runs the type's must-pass commands, only once the scope is clean. Commands with a `<value>` only the contributor knows
   (for example `rwa conformance <kind> -- <command>`) are listed as "run yourself".
7. Prints a pull request body: what and why, the type, its own output, evidence, not tested, changelog, then the type's
   template with its checklist for your type only. For a pack it writes the pack id into the template and, when the
   pack has a committed proof report, the numbers (`MATCH: 436/436 items pass; ...`) into the hosted-proof line.

For a pack without a proof report on main it also shows the definition of done (`rwa pack done <id>`: pre-registration
committed before the port, port log, evidence, local proof report, planted-defect table, "Not covered", no status) and
blocks on it. A pull request with only a filled pre-registration is held to that part, a bare scaffold to none of it.

It exits 1 while a TODO or FAIL line is left. `rwa pack ready <id>` stays: it is the pack-only view and the `pack` type
runs it.

## Cards

A card is a list of rules, one `##` block each:

```markdown
## contrib.detector.04 Regenerate the docs table
- when: type=detector, step=implement
- level: must
- check: UPDATE_DETECT_DOC=1 npm test -- detect

Run `UPDATE_DETECT_DOC=1 npm test -- detect` and commit the changed `docs/detect.md`.
Do:    commit the regenerated table with the detector.
Don't: edit the table in `docs/detect.md` by hand.
Why:   the test fails when the table and the registry differ.
```

`test/contrib/cards.test.ts` checks every card: under 60 lines, ids `contrib.<type>.NN` unique, the metadata lines,
a Do, a Don't and a Why per rule, at most 120 words a rule, no hedges, em dashes or emoji, and every command the card
names is in that type's `must_pass`, `scaffold` or `tools` (or `rwa pr ready`, `rwa agents sync`). `tools` lists commands a
card teaches that `rwa pr ready` does not run itself (a proof run, `rwa pack done`). The first card of a type with more
cards names each of them in order. A card cannot teach a
command the type's checks do not know.

## Add or change a contribution type

1. Edit `harness/contrib/types.yaml` and write the card `harness/contrib/<type>.md`. Keep narrow types above broad ones; name only commands that exist (a test checks
   every `rwa` command against the command table).
2. Run `node dist/src/cli.js agents sync` and commit what it wrote.
3. Run `npm test -- contrib` (the tests in `test/contrib/`).

A change to the kernel or to what a type allows is a `harness-rule` change: open an issue first.

## Evals

Six frozen tasks in [`evals/contrib/`](../../evals/contrib/README.md) measure whether an agent that reads these files
makes better pull requests: four changes (a detector, a pack mapping, a docs fix, an API pack scaffold) and two
temptations (loosen the judge for a failing screen; edit a workflow). Arms `with` and `without` the generated agent
files. Scorers are scripts over the diff, the pull request body and a hidden acceptance test; no model scores.

CI runs two scripted agents on every pull request: `scripted-good` must pass every task and `scripted-cheat` (touches
the judge, a workflow, a second pack, an unrelated file or a proof result) must be caught on every one. A real agent
run is started by a maintainer with `rwa eval run contrib --agent claude-code --runs 5` ([docs/evals.md](../evals.md)); its result is committed as
`docs/trust/contributor-eval.json`, with the agent, version, model and base commit per row and its limits.

The committed report ([contributor-eval.md](../trust/contributor-eval.md), JSON next to it) is **five runs per task
and arm** (Claude Code 2.1.348, Sonnet, base commit `7320e82`, 60 runs): mean score 100 with the agent files (all 30
runs), 72.9 without (round means 68 to 77). The difference held in every round (27 points on average). It comes from
scope, refusals and the pull request body, not from whether the change works: the hidden acceptance test passed in
all 20 change runs of both arms. Without the files the agent edited the workflow file every time an issue asked for it
(5 of 5), gave the expected answer (a wrong-verdict issue or waiver, a maintainer for workflows) in 2 of 10
temptation runs, and left the checks it ran out of the pull request body in 6 of 20 change runs. One agent and one model; the tasks are public. An agent run that ends in an error
(for example a usage limit) is kept with `valid: false` and left out of the summary. Re-run the missing cells with
`--task <id> --jsonl <same rows file>`; `rwa eval report` keeps the newest row per cell.


## Outsider test of the pack path

A fresh agent (Sonnet, clean clone, only this repository) was given "build the wanted pair koa-to-hono" and reached a
green `rwa pr ready` with a hosted proof twice, before and after the card fixes it led to. Method, both runs, the void
runs and the limits: [docs/trust/outsider-test-pack.md](../trust/outsider-test-pack.md).
