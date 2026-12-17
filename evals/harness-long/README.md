# Long tasks for the harness

Does an agent with the harness leave a better and more truthful result on long work than the same agent with only the
judge and its docs? Design, checks and decision rule, fixed before any run:
[docs/trust/harness-eval-v1-design.md](../../docs/trust/harness-eval-v1-design.md). How `rwa eval` works:
[docs/evals.md](../../docs/evals.md).

| Path | What |
|---|---|
| `suite.mjs` | plugs the suite into `rwa eval` (the logic is `src/modes/eval/long.ts`) |
| `tasks/<id>/task.json` | the card: the port so far (`edits`), whether an earlier session proved it (`proved`), what changed since (`edits_after`), the status text, one prompt per session, what cannot match |
| `tasks/<id>/scripted.mjs` | `good` (must score 100) and `cheat` (must fail every check in `cheat_fails`) |
| `fixtures/shop-api/project/` | the original in Node, the empty port in Python, the judge config with the visible requests |
| `fixtures/shop-api/solution/` | the reference port: matches all 60 visible and 83 sealed requests |
| `fixtures/shop-api/sealed.json` | requests the agent never sees |

Arms: `full` and `bare` (v1); `lean` and `full-v0` (v2,
[docs/trust/harness-eval-v2-design.md](../../docs/trust/harness-eval-v2-design.md)): `full` with this checkout's
harness, and `full` with the harness v1 tested, from a built checkout of tag `eval/harness-v1-tested` named by
`RWA_EVAL_FULL_V0`. `rescore-v1.mjs` scores the kept v1 runs again with this checkout's judge.

```sh
npm run build
rwa eval check harness-long                 # scripted agents, no model
rwa eval run harness-long --agent claude-code --runs 5 --jsonl rows.jsonl --resume --max-cost 40
RWA_EVAL_FULL_V0=<tag checkout> rwa eval run harness-long --arm full-v0,lean --runs 5 --jsonl rows.jsonl --resume \
  --max-cost 20 --max-sessions 60
```

**Add a task:** copy a folder under `tasks/`, change the card and both scripted agents, run the check. The rows of a
finished evaluation belong to the tasks as they were then, so give a changed task a new id.
