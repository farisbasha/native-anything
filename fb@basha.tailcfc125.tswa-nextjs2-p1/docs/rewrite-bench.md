# RewriteBench

A benchmark for **agents that rewrite software**: every agent ports the same reference service, a script scores how
close the port is, and the numbers are reproducible. No model is involved in scoring. v1 covers API tasks that run
fully in Docker on Linux, so scoring can run in CI; app tasks come later (see "Not in v1").

Leaderboard data and a ready-made page: [`bench/site/`](../bench/site/index.html) (`leaderboard.json`,
`rewrite-bench-table.js`, `index.html`). Task cards: [`bench/tasks/`](../bench/tasks).

## The tasks

| Task | Reference (pinned) | Target | Entries |
|---|---|---|---|
| `realworld-gin-to-express` | Go Gin + GORM + SQLite RealWorld API, `de2be2a` (MIT) | Express (Node 20+) | 2 scripted baselines, 1 author reference run |
| `realworld-gin-to-fastapi` | same | FastAPI (Python 3.11+) | none yet |

A **task card** (`bench/tasks/<id>/task.json`, schema `rewrite-anything/bench-task@0`) pins the source repo and commit,
names the target stack and a heuristic stack check, the budget, the submission contract, the public inputs, the
visible corpus, the hidden generator and the scoring rules. `rwa bench show <task>` prints it as a brief.

## What an agent gets and must deliver

`rwa bench kit <task> --out <dir>` builds the agent's workspace: `TASK.md`, the pinned source and spec clones in
`inputs/`, the reference rig (a Dockerfile that builds the Gin service from the pinned commit), and a
`rewrite-anything.api.json` that runs the **visible suite** against the reference, so the agent can loop on
`rwa prove api` as often as it likes. The kit contains no hidden-suite code.

`rwa bench kit <task> --out <dir> --harness` builds the same kit plus the rewrite-anything harness: the agent files
`rwa init` writes (the kernel, [harness/kernel.md](../harness/kernel.md)) and a started migration (approvals `auto`,
since no person takes part in a bench run), so the agent can follow `rwa next` with the pinned source as the original.
`TASK.md` then asks the submitter to report `"harness": "rewrite-anything harness <version> (kernel + rwa next)"` in
`bench-submission.json`. The same agent with and without `--harness` on the same task is the reproducible measure of
what the harness adds to the outcome; [agent evals](evals.md) measure the behaviour. No such pair is recorded yet.

A submission is a folder with a `Dockerfile` (service on port 3000, ready when `GET /api/tags` answers, all state
inside the container, an empty database on every fresh container) and a `bench-submission.json`:

```json
{ "task": "realworld-gin-to-express",
  "agent": { "kind": "agent", "name": "...", "model": "...", "version": "...", "harness": "..." },
  "usage": { "tokensInput": 0, "tokensOutput": 0, "wallClockSeconds": 0 } }
```

Usage is whatever the harness measured. Missing usage is shown as "usage unreported" and is never ranked as within
budget. Budgets (v1: 120 minutes, 3,000,000 tokens) were chosen by the maintainers, not derived from data.

## Scoring

`rwa bench run <task> --submission <dir> --seed <s>` builds the reference and the submission in Docker, resets both to an
empty database, replays each suite against both and compares them with API mode's comparators (status, selected
headers, normalised JSON bodies; the reference is also run twice to measure its own noise).

- **Visible suite**: the public RealWorld Bruno collection (157 requests) plus 4 generated edge probes per request, 301 requests.
- **Hidden suite**: 6 generated scenarios (about 305 requests): register and log in two users, update the profile,
  follow, write articles with tags (unicode and punctuation in titles), list with filters and paging, favourite,
  comment, edit and delete as owner and non-owner, odd input (missing token, bad token, malformed JSON, wrong method).
- **Per request**: it keeps its credit only if nothing differs. A wrong status code costs the whole request, and so does a
  request that could not be made because an earlier step failed (a cascade). Other differences cost by severity
  (high 1, medium 0.5, low 0.1, capped at the request). Differences between two runs of the reference itself (noise)
  and waivers are not counted.
- **Suite score** = 100 x share of requests keeping their credit. **Total** = 40% visible + 60% hidden.
  **Gap** = visible minus hidden: a large gap means the port fits the public corpus better than the service.

Two things the first scorer got wrong and the table now reflects (found by running the baselines before publishing anything):
a server answering 404 to everything scored 74 when cascaded requests were excluded, and 57 when cascades cost only
their low severity. It now scores 2.4. Run the scripted baselines after any change to scoring.

## The hidden suite and how leakage is limited

The generator (`src/modes/bench/holdout/realworld.ts`) is **public**. What an agent cannot know before scoring is the
**seed**: names, titles, tags, bodies, which fields are edited, paging values, the order and which negative cases appear.
The reference answers every request live, so there are no stored expected values to steal. Rounds work like this:

1. Before a round the maintainers publish `sha256` of the seed (`rwa bench commit --seed-file <f>`).
2. The seed stays in a file or `RWA_BENCH_SEED`, never in this repository, and never on the command line of shared machines.
3. Submissions are scored with it; results record the commitment, not the seed.
4. When the round closes the seed is revealed and anyone can check it against the commitment and re-run.
5. Each round uses a new seed.

What this does **not** stop: an agent that reads this repository can learn every kind of check the hidden suite makes
(and it can read the reference source, which is the point of the task). The hidden suite limits memorising the
visible corpus, not studying the service. Rows scored with a public seed (smoke rounds, all baselines, the
author run) say "public seed" in the table: they cannot limit leakage at all. The hidden suite writes only aggregate
numbers and counts by category; request ids, paths and bodies of the hidden suite never go in a result file.
Submissions are untrusted code: run them in Docker as the scorer does (1 GB, 1 CPU, no mounts), on a machine you do not care about.

## Result files and the leaderboard

`rwa bench run` writes `result.json` (schema `rewrite-anything/bench-result@0`): task id and card hash, run id, date,
tool version, trust level (`scripted`, `self-reported`, `maintainer-run`), the agent manifest, usage and budget status,
stack check, holdout commitment, both suite scores (counts by severity and category) and the total. A task card change
invalidates old results: `rwa bench leaderboard` refuses to mix them.

Every leaderboard row shows the harness the agent ran in (`agent.harness` of the submission, "not reported" when it
was left out), next to the agent and the model.

`rwa bench leaderboard` turns `bench/results/<task>/<entry>/result.json` into `bench/site/leaderboard.json` and a static
`index.html`. The page is one custom element, `<rewrite-bench-table src="leaderboard.json">` (no dependencies, light and
dark, data may also be inlined); the docs site can embed the same element. A test fails when the committed
`leaderboard.json` is stale.

## Honest status of the table (15 Dec 2026)

| Entry | Trust | Visible | Hidden | Total |
|---|---|---|---|---|
| author-port (Claude Code, the benchmark author's own run) | self-reported, public seed | 100 | 94.8 | 96.9 |
| echo-stub (scripted: empty envelopes, echoed bodies) | scripted | 2.3 | 3.9 | 3.3 |
| noop (scripted: 404 for everything) | scripted | 3.0 | 2.0 | 2.4 |

The author run is not an independent entry: the same session built the scorer, saw the generator code, and used a
public seed. Its value is that the pipeline works end to end with a real port and that the hidden suite found
something the visible one missed (details in `bench/results/realworld-gin-to-express/author-port/NOTES.md`: a
Gin quirk in `author.following` for anonymous readers). **No independent agent has been run yet.**

## Not in v1

App tasks (Expo to SwiftUI or Compose) need simulators or devices and are not automatable on Linux CI; DB-state and
side-effect comparison are available in API mode but not used by these tasks (the contract does not expose a
database); the access matrix is off; the FastAPI task has no entries; token and time budgets are self-reported, not
enforced; a secret-seed round has not been run.
