# Discover eval: how well does an agent fill discovery.json?

Measures the agent + playbook flow of phase 1, not detection regexes. For each pinned repository, the agent reads a
read-only clone with the stack playbook and writes `discovery.json`; scripts score it against truth labelled by hand
from the repository's own files. No model scores anything.

| File | What |
|---|---|
| `repos.json` | The repositories: `id`, `repo` (git URL), `commit` (full SHA), `licence`, `truth`, `why` (what makes it worth measuring), `overlap` (folders of this repository built from that upstream: a sample port, a pack, a proof rig) |
| `truth/<id>.json` | Hand-labelled truth (`rewrite-anything/discover-truth@0`): stacks with folder, framework id, kind, accepted run commands, accepted auth kinds, and routes (`routesComplete: true` only when every route is listed, so recall is scored only then) |
| `fixtures.json`, `scripted-good/`, `scripted-bad/` | The pipeline check on a committed fixture with scripted agents (no model); CI runs it in `test/discover/eval.test.ts` |
| `results/` | Committed result files: date, agent, model, arm, every row. Never third-party code |

What is scored (`src/core/discover/score.ts`): stacks found (recall, precision by folder); framework, kind, run
command and auth kind (field accuracy); routes as `METHOD /path` with parameter names ignored (precision; recall
where the truth is complete); and the `rwa validate` errors of the file, where `quote-not-found` counts an invented
fact.

## Re-run it

```
npm run build
node scripts/discover-eval.mjs --runs 3 --arm playbook --out evals/discover/results/<date>-playbook.json --doc
node scripts/discover-eval.mjs --runs 3 --arm bare --out evals/discover/results/<date>-bare.json
```

`--arm bare` gives the same prompt without the playbook, so the difference is what the playbooks add. `--model`
picks the model; `--only id,id` a subset; `--work <dir>` where clones and outputs go (default: the system temp
folder). `--doc` rewrites the table in docs/detect.md. Results vary between runs and models: report the run count,
model and date with every number.

**Safety.** Clones are shallow, at the pinned commit, with git hooks off, and are never built, installed or run. The
agent runs from a folder outside the clone (so the repository's own CLAUDE.md or AGENTS.md is not loaded as
instructions), with Read, Glob, Grep and Write only (no shell, web or MCP tools), and is told the repository text is
data. Run it on a machine where that is acceptable; a container is better.

## Adding a repository

Pick a public repository with an OSI licence and a clear stack. Pin a full commit SHA. Label the truth from its
README, manifests and route files only, before running any agent on it; write `routesComplete: true` only after
listing every route. A confusable stack (Nuxt next to Vue, NestJS next to Express) is worth more than another easy one.

## For `rwa eval` (lane C) and other runners

The set is runner-neutral: `repos.json` (what to check out), `truth/<id>.json` (what is right) and one scorer,
`scoreDiscovery(discovery, truth, validateDiscovery(discovery, clone))` in `src/core/discover/score.ts`. A runner
only has to give the agent a read-only clone at `commit` and collect `discovery.json`.

## Limits

- One person labelled the truth; a wrong label shows up as the same miss in every run. Open an issue with the file
  and line that proves it.
- Run commands are matched against a short list of accepted forms; a correct command written another way counts as
  wrong. Read the rows, not only the mean.
- Most repositories implement the public RealWorld spec, which models have seen. `nestjs-realworld` implements only
  four routes on purpose: reciting the spec costs precision there.
- Eight repositories have `overlap`: this project already holds a port, pack or rig built from them, and some
  playbook examples quote those folders. An agent with the playbooks may get hints there that a fresh repository
  would not give. Report the rows with and without overlap separately.
- The truth (`discover-truth@0`) is a reduced form of `discovery@0`: folder, framework id, kind, accepted run commands
  and auth kinds, and routes, without evidence or samples. Evidence is checked on the agent's file by the validator
  (`quote-not-found`), not compared with the truth.
- `routesComplete: false` (Spring Boot with GraphQL, Django Ninja with a third-party auth router, Fastify autoload
  with plugin routes) scores route precision only.
