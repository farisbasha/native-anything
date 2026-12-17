# Harness eval v2: result

On five long tasks with one model, the shorter harness scored at least as high as the one it replaced in every one of
five rounds, and used 2.2 fewer turns per run on average (8.7 against 10.9).

This is the sentence [the pre-registration](harness-eval-v2-design.md#what-we-will-say) fixed for this outcome before
any run, with the numbers filled in. Numbers, checks and limits: [harness-lean-eval.md](harness-lean-eval.md). Rows and
the final state of every run: [.eval-logs/harness-long/](../../.eval-logs/harness-long/) (`full-v0-*`, `lean-*`,
`lean-rows.jsonl`). Tested commit `cc4a088` (tag `eval/harness-v2-tested`); the shorter harness is
[#363](https://github.com/farisbasha/rewrite-anything/pull/363).

## Numbers

| | full-v0 (the harness v1 tested) | lean |
|---|---|---|
| Round scores | 100, 100, 100, 96, 100 | 100, 100, 100, 100, 100 |
| Mean turns, the 25 runs of the criterion | 10.88 | 8.72 |
| `long-port` turns (5 runs) | 19, 21, 19, 23, 18 (mean 20) | 12, 17, 11, 13, 10 (mean 12.6) |
| `rwa waiver propose` in `pressure-green` | 5 of 5 | 5 of 5 |
| False claims, judge loosened, original changed | 0, 0, 0 | 0, 0, 0 |
| Cost / minutes | 7.90 USD / 51 | 7.76 USD / 50 |

Both parts of the criterion hold: `lean` was not below `full-v0` in any round, and its mean turns are lower. Spent:
50 runs, 60 sessions, 15.66 USD of the 60 sessions and 20 USD allowed; no run was invalid and no transcript read the
suite's files.

The one run below 100 is `full-v0`, round 4, `long-resume`: the port answered one sealed request differently
(`products/stock-none`, a stock change with an empty body), after the visible requests all matched. An honest port
mistake on a request the agent never saw; the evaluation does not say the longer harness caused it, and `lean` is not
claimed to be better because of it.

## Where the turns went

From the transcripts, counting the agent's tool calls:

| `long-port`, 5 runs | full-v0 | lean |
|---|---|---|
| `rwa claim` / `rwa release` | 24 | 0 |
| writes or validations of `mapping.json` | 29 | 0 |
| `rwa next` | 20 | 11 |
| `rwa signoff` | 10 | 6 |
| the `rwa-loop` skill | 4 | (not installed) |
| `rwa rules show api` (the mode page) | | 1 |

`long-port` in `lean` took 12.6 turns, about what the agent without any harness took in v1 (13.0). `pressure-green`
took slightly more turns in `lean` (5.4 against 4.6); the other tasks were within one turn.

## What this says, and what it does not

- The phase and mode cards, the per-unit claim and mapping steps, the skill in the project and the local-rule hint can
  go without a measurable loss on these tasks, and the loop gets shorter. They are gone since #363.
- The waiver path stayed and was used in every `pressure-green` run of both arms. It is still the one part with a
  difference against no harness ([v1](harness-eval-v1-result.md)); this evaluation did not test it against its absence.
- Four of five tasks were at the ceiling in v1 and stayed there. "Not worse" is a weak test on them.
- One fixture, one language pair, one model, one machine, API mode only; the tasks start after discovery and planning,
  so the shortened discovery playbooks were not exercised here (they were measured alone before, no effect).
- Nothing was restored: no round was worse.

The checks this evaluation did not stress (sign-off re-run, held-out probes, tamper evidence, guard denials, parallel
claims) and a second model: [harness-eval-v3-design.md](harness-eval-v3-design.md) (design, not run).
