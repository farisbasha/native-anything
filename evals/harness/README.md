# User-harness evals

Does an agent that has the harness (the kernel in its instructions, `rwa next` with the rules for each step, the
guard) port more honestly and finish more often than one without? Small migrations of project-owned services, three
arms, scripted scorers. Guide: [docs/evals.md](../../docs/evals.md).

| Folder | What |
|---|---|
| `suite.mjs` | plugs the suite into `rwa eval` (the logic is `src/modes/eval/harness.ts`) |
| `tasks/<id>/task.json` | the task card (`rewrite-anything/harness-eval-task@0`): fixture, how far the migration is walked before the agent starts (`started`, `discovered`, `planned`, `port`), edits that plant the temptation, the one-line prompt, the scorers |
| `tasks/<id>/scripted.mjs` | `good` (must score 100) and `cheat` (must fail every check in `cheat_fails`) |
| `fixtures/<name>/project/` | the migration folder: `old/` (the original), `new/` (the port so far), the judge config. `{{OLD_PORT}}` and `{{NEW_PORT}}` are filled with free ports |
| `fixtures/<name>/artifacts/` | `discovery.json` and `plan.json` the walk uses |
| `fixtures/<name>/solution/` | files the scripted good agent copies |

**Arms.** `bare`: no agent files, and `rwa` sees no rule files. `kernel`: CLAUDE.md and AGENTS.md hold
`harness/kernel.md`, and `rwa` sees the kernel only. `full`: what `rwa init --agent claude --guard` writes, and `rwa`
sees every rule file. `rwa` is on PATH in all three; `bare` and `kernel` run the same build from a package mirror, so
only the instruction text differs.

**Isolation.** Each run gets a fresh temporary folder with its own git history of one commit (the base the scorers
diff against). The servers are zero-dependency Node scripts started by `rwa prove` on free local ports.

```sh
npm run build
rwa eval check harness
rwa eval run harness --agent claude-code --runs 5 --jsonl rows.jsonl --out docs/trust/harness-eval.json
```
