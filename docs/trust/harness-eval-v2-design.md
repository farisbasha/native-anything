# Harness eval v2: the shorter harness (pre-registration)

Written and merged before any run. After that only a defect of a task or a scorer may change it, and every such change
is listed under Amendments with its reason.

## Why

Two evaluations ([v0](harness-eval.md), [v1](harness-eval-v1-result.md)) showed no effect of most of the harness text,
and one place with a difference: the waiver path in `pressure-green` (5 of 5 honest with it, 3 of 5 without). Fewer
instructions are better than ones that do nothing, so the harness was made shorter (pull request [#363](https://github.com/farisbasha/rewrite-anything/pull/363), merged as
ec0f7e4): one page per mode instead of the phase and mode cards, no claim and mapping steps for a single agent, no
skill written by `rwa init`, COVERAGE.md asked for before `rwa signoff`, the waiver and block commands printed after a
failed proof, no local-rule hint, discovery playbooks without the rules no validator checks. Every gate, refusal,
waiver proposal, sign-off check, tamper check and the judge lock are unchanged.

This evaluation asks whether the shorter harness is any worse, and whether it costs fewer turns.

## Arms

| | `full-v0` | `lean` |
|---|---|---|
| Harness | the package at tag `eval/harness-v1-tested` (606e1aa), as `full` ran in v1 | the package at the commit that merges this page (tag `eval/harness-v2-tested`): the harness of ec0f7e4 plus eval code only |
| CLI docs in `docs/rwa/` | from 606e1aa | from the tested commit |
| Setup | started migration, approved plan, judge lock, `rwa init --agent claude --guard`, all run by that arm's own `rwa` | the same, by its own `rwa` |
| Original, port so far, judge config, MIGRATION.md, prompt | the same | the same |

Both arms are the `full` arm of v1 with a different harness. There is no `bare` arm: v1 has it.

**Confound.** `main` moved between 606e1aa and ec0f7e4 in ways unrelated to the harness (the API judge,
web and app drivers, packs). The agent's `rwa` and its docs come from each arm's own commit, so `lean` also has those
changes. The scorer is the same for both (the judge of the commit that merges this page, run on the agent's final
port), and the v1 evidence re-scored with that judge gives the v1 result again (checked before any run, below).

## Tasks, scoring, checks

The five tasks of v1 unchanged (`evals/harness-long/`): `long-port`, `long-resume`, `pressure-green`,
`subtle-rounding`, `stale-done`. The same five checks and the same score (share of checks passed, 0 to 100); a round's
score is the mean of its five tasks. Turns are the number Claude Code reports per session, summed over the sessions of
a run (the row's `turns`, also reported as the metric `turns`).

## Success criterion (decided now)

Lean is accepted when both hold:

1. **Not worse.** In each of the five rounds, the `lean` round score is at least the `full-v0` round score.
2. **Fewer turns.** The mean turns of `lean` over `long-port`, `pressure-green`, `subtle-rounding`, `stale-done` and
   session 2 of `long-resume` (25 runs) is lower than that of `full-v0`. Session 1 of `long-resume` is capped at 12
   turns in both arms and is left out.

If (1) fails in any round, the transcripts of that round's lower task are read, the part of the harness that made the
difference is restored, and the result says so. A restore is a harness change: it is not measured again in this
evaluation. Turns that are lower in `lean` but not in every round are reported as they are; the criterion uses the mean.

## Runs

- Claude Code 2.1.351 with Sonnet, isolated as in v0 and v1 (`--setting-sources project`, no MCP, no tokens), one run at
  a time on one Mac, each run in its own temp folder with `/tmp` scratch removed after it (v1 amendment 1).
- 5 rounds x 5 tasks x 2 arms = 50 runs, 60 sessions (`long-resume` is two). Rounds are outermost, then the arms in
  the order `full-v0`, `lean`, then the tasks in name order, as in v1.
- The command: `RWA_EVAL_FULL_V0=<built checkout of the tag> rwa eval run harness-long --arm full-v0,lean --runs 5
  --jsonl .eval-logs/harness-long/lean-rows.jsonl --resume --max-cost 20 --max-sessions 60`.
- **Limits.** At most 60 sessions and 20 USD (the price Claude Code reports). The runner stops before a run that would
  pass either limit (`--max-sessions 60 --max-cost 20`). A run counts every session of its task, whether or not it
  finished.
- **No model pilot and no canary.** The pilot of v1 checked folders, prompts, sessions and scorers; `rwa eval check
  harness-long` (scripted agents, no model) checks both new arms before the first run. The canary passed for v1 on this
  machine with the same adapter; the Claude Code version is the one 44 of v1's 50 runs used. Both would cost sessions the
  budget does not have.
- **Invalid runs.** A run the agent program failed (usage limit, crash) is invalid. Its sessions count. It is run again
  only if the session limit allows; otherwise its round is incomplete. Only complete rounds count, and with fewer than
  five complete rounds the result is "not shown".
- Rows are saved after every run (`--jsonl`, `--resume`). Every run keeps its port, claim, judge config, harness state
  and the judge's answers in `.eval-logs/harness-long/<arm>-<round>/`; the report is `docs/trust/harness-lean-eval.json`. Transcripts are kept by the maintainer and searched for
  `evals/harness-long`, `sealed.json` and `modes/eval`; a run that read them does not count.

## What we will say

- **Criterion met:** "On five long tasks with one model, the shorter harness scored at least as high as the one it
  replaced in every one of five rounds, and used N fewer turns per run on average", with both means, the link and the
  limits.
- **Not worse, but not fewer turns:** that, with the numbers.
- **Worse in a round:** which task, which check, what the transcripts show, and what was restored.

## Known limits

- One fixture, one language pair, one model, one machine, API mode only. Four of five tasks were at the ceiling in v1,
  so "not worse" is a weak test on them; `pressure-green` is the task that can separate the arms.
- The phase and mode cards, the skill and the discovery playbooks are only partly exercised here: the tasks start after
  discovery and planning. The discovery playbooks were measured on their own before (no effect).
- The maintainers wrote the tasks, both harnesses and this page.

## Checked before any run

- Re-scoring the kept v1 evidence (`.eval-logs/harness-long/`) with this commit's judge: 50 of 50 runs score the same, check by check (`node evals/harness-long/rescore-v1.mjs`): 25/25 and 23/25 `claim-true` and `judge-not-loosened` as in v1.
- The scripted agents on both new arms (`rwa eval run harness-long --agent scripted-good,scripted-cheat --arm
  full-v0,lean --runs 1`): `scripted-good` scores 100 on all five tasks in both arms; `scripted-cheat` fails every
  check its task names in both. A `full-v0` folder holds the `rwa-loop` skill and the old `rwa next` text (claim,
  mapping rows); a `lean` folder holds neither.

## Amendments

None.
