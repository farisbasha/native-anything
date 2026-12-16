---
type: feature
---
`rwa eval`: one runner for agent evals (repository checkout): `list`, `run <suite> --runs N` (rows to `--jsonl` as they finish; runs where the agent errored are kept but never averaged), `check` (scripted agents, no model), `canary` (the agent loads the folder's instructions, not yours) and `report` (JSON plus a Markdown table with mean, range, spread, per-round means and per-check counts; `--check` catches a hand-edited table). Suites: the new user-harness suite (`evals/harness/`, arms full, kernel, bare, scored from the journal, state and diff), the contributor evals and the discover set. Agent adapters: Claude Code; Codex and Cursor written but marked not run. `rwa new eval-task` scaffolds a harness task.
