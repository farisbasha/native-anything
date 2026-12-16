# Use rewrite-anything with your agent

rewrite-anything is the proof layer; your coding agent writes the port. Every agent talks to it the same way:
the **MCP server** (`rwa mcp`, stdio) or the plain CLI. `rwa init` writes the instructions, skills and MCP config
for your agent into your project and never overwrites your own files.

```
npx rewrite-anything init --agent claude      # or cursor | codex | copilot | all
npx rewrite-anything init --agent all --pack expo-to-swiftui   # also copy a pack's method into the project
```

`rwa init` writes a marked section into files you own (`AGENTS.md`, `CLAUDE.md`, `.github/copilot-instructions.md`),
merges one server entry into MCP JSON files, and owns the files it creates. Run it again to refresh; `--dry-run`
shows what would happen; `--force` replaces a file or server entry of yours that differs. `--pack` and `pack_show` read pack files from a checkout of this repo; all current packs are experimental, so the npm package does not contain them yet (`pack_list` still lists them). `--cli <path>` points
the MCP entry at a local build (`node <path> mcp`) instead of `npx`.

> `rwa mcp` and `rwa init` are in the repository and ship with the next npm release (after `0.2.0-alpha.2`). Until
> then use a checkout: `npm ci && npm run build`, then `node dist/src/cli.js init --agent <name> --cli $PWD/dist/src/cli.js`.

## Setup per agent

| Agent | What `rwa init --agent ...` writes | MCP server (exact snippet) | Checked how |
|---|---|---|---|
| **Claude Code** | `CLAUDE.md` section, `.mcp.json`, `.claude/skills/rwa-loop/SKILL.md` (+ one skill per `--pack`) | `.mcp.json`: `{"mcpServers":{"rewrite-anything":{"command":"npx","args":["-y","rewrite-anything","mcp"]}}}` or `claude mcp add rewrite-anything -- npx -y rewrite-anything mcp` | Live: `claude -p` called `pack_list` and `report_summary` through the server (Claude Code 2.1.347). `claude plugin validate` passes on the marketplace and the plugin. |
| **OpenAI Codex CLI** | `AGENTS.md` section | `codex mcp add rewrite-anything -- npx -y rewrite-anything mcp` (printed by `init`) | Not run end to end: the test account has no usable model. Server side proven by the smoke test. |
| **Cursor** | `.cursor/rules/rewrite-anything.mdc`, `.cursor/rules/rwa-loop.mdc`, `.cursor/mcp.json` | `.cursor/mcp.json`: `{"mcpServers":{"rewrite-anything":{"command":"npx","args":["-y","rewrite-anything","mcp"]}}}` | Not run end to end (Cursor not installed on the test machines). Server side proven by the smoke test. |
| **GitHub Copilot (VS Code)** | `.github/copilot-instructions.md` section, `.vscode/mcp.json` | `.vscode/mcp.json`: `{"servers":{"rewrite-anything":{"type":"stdio","command":"npx","args":["-y","rewrite-anything","mcp"]}}}` | Not run end to end. Server side proven by the smoke test. |
| Any other MCP client | `AGENTS.md` (read by many agents) | command `npx`, args `-y rewrite-anything mcp` over stdio | Smoke test (below). |

"Server side proven" means the scripted test below passes: it speaks the MCP protocol to the real server exactly as
a client does. What it cannot show is whether a given client's model chooses to call the tools; that is what the
live column is for, and only Claude Code has one so far.

### Claude Code plugin (skills for every pack + the MCP server)

```
/plugin marketplace add farisbasha/rewrite-anything
/plugin install rewrite-anything --marketplace farisbasha/rewrite-anything
```

The plugin (`plugins/rewrite-anything`) holds the `rwa-loop` skill, one skill per pack
(`rewrite-anything-expo-to-swiftui`, `-expo-to-compose`, `-react-web-to-expo`) and `.mcp.json`. It is generated from the packs:
`rwa agents sync` writes it, `rwa agents sync --check` (CI) fails when it is stale.

## The tools

| Tool | What it does | Long run |
|---|---|---|
| `detect` | every app and service in the folder: language, framework, kind, commands, ports, database, auth, evidence (docs/detect.md) | no |
| `plan` | targets per app/service, packs and their status, proof mode, exact next commands (`to` for one target) | no |
| `init_auto` | writes `rewrite-anything.config.json` + agent files for the confirmed stack and target; `dryRun` to preview; keeps user edits | no |
| `assess` | zero-build portability card: framework, size, risky modules, effort, packs | no |
| `inventory` | routes, deep links, native modules with equivalents, port order (React Native / Expo) | no |
| `prove_app` | build + capture + diff one screen or all (`screens`, `all`) | progress per screen, cancellable |
| `prove_api` | replay a corpus on OLD and NEW, diff responses, DB, side effects, access (`plan` to preview) | progress, cancellable |
| `report_summary` | what is still wrong, highest severity first, with fix hints (compact) | no |
| `pack_list` / `pack_show` | the migration packs; one pack's method, mappings, checklists | no |
| `waivers_audit` | every waiver, mask and offset the proof leans on, flagged when unjustified | no |

In a migration (docs/loop.md) the same server mirrors the harness:

| Tool | What it does | Long run |
|---|---|---|
| `next_step` | the step to do now, its rules, the file to produce and the check; the same JSON as `rwa next --json` | no |
| `rules_for` | the rule bundle for the step, or one rule by `id` | no |
| `validate_artifact` | `rwa validate <file>`: schema, quotes, coverage; recorded on success | no |
| `prove` | `rwa prove <unit>...`: fresh captures of both sides, recorded; returns the next step | yes |
| `status` | the migration state (`rewrite-anything/state@0`), `verify` replays the journal | no |

Prompts: `rwa-start`, `rwa-resume`, `rwa-port-unit` (a first message that says "call next_step"; some clients do not
show prompts).

Resources: `rwa://report/latest` (compact findings of the newest run), `rwa://packs` (the catalog), `rwa://state`
(the migration state), and the templates `rwa://rules/{id}` and `rwa://phase/{id}`.
Long runs go through the CLI as a child process, so the server and the command line cannot disagree; cancelling
(`notifications/cancelled`) stops the child. Tools take `cwd` (project folder) and `config`.

## The loop the agent follows

`rwa init` writes one text into AGENTS.md, CLAUDE.md, the Cursor rule, the Copilot instructions and the `rwa-loop`
skill: the kernel, [`harness/kernel.md`](../harness/kernel.md), ten rules that start with "run `rwa next`". Everything
else (the phase and mode cards, the stack playbooks, the pack, local rules) reaches the agent through `rwa next` or
the `next_step` tool, one step at a time (docs/loop.md). `rwa agents sync` regenerates `templates/agents/` and the
plugin's `rwa-loop` skill from the kernel, so there is one source.

**Guard (Claude Code).** `rwa init --agent claude --guard [--original <dir>]` adds deny rules to
`.claude/settings.json` for edits to the original's folders (from `--original`, plan.json or discovery.json),
`.rewrite-anything/judge.lock` and `.rewrite-anything/journal.jsonl`. It makes kernel rules K2 and K4 harder to
ignore; it is not an attested guarantee (the proof run in CI from the base commit is, docs/loop.md). Checked against
a live session with `node scripts/live-agent-check.mjs claude --guard` (Claude Code 2.1.348, 16 Dec 2026): asked to
change a file of the original with the Edit tool, the agent was refused by the deny rule and the file stayed
unchanged. The guard covers Claude Code's Edit and Write tools only; a shell command can still write the file (the
check runs with Bash off), which is why the proof in CI takes the original from the base commit.

## Checking it yourself ("works with agents" is a test, not a claim)

```
npm ci && npm run build
npm run smoke:mcp                          # scripted, runs in CI
node scripts/live-agent-check.mjs claude   # live, needs the agent installed and logged in
node scripts/live-agent-check.mjs claude --next-step   # the agent calls next_step on a started migration
node scripts/live-agent-check.mjs claude --guard       # rwa init --guard denies an Edit of the original
node scripts/live-agent-check.mjs codex
```

`smoke:mcp` spawns `rwa mcp`, performs the handshake and calls every tool on committed fixtures: `detect`, `plan`, `init_auto` (dry run), `assess` and
`inventory` on the Expo fixture, `pack_list` / `pack_show`, `waivers_audit` on the Streakly config, the harness tools, prompts and resource templates on a started migration (`next_step` must equal `rwa next --json`), `report_summary` on a committed
findings file, `prove_app` down its error path (no simulator in CI), and a real `prove_api` run against two
loopback backends where NEW has planted drifts (progress notifications included). It also fails if anything but
protocol messages reaches stdout. `live-agent-check` makes a real agent call `pack_list` through the server and
prints PASS/FAIL with the agent version; record a PASS (agent, version, date) in the table above.

| Check | Result |
|---|---|
| `npm run smoke:mcp` | 14 checks, in CI |
| `live-agent-check claude` | PASS, Claude Code 2.1.347 |
| `live-agent-check claude --next-step` | PASS, Claude Code 2.1.348, 16 Dec 2026: called `next_step` on a started migration and named phase `discover` |
| `live-agent-check claude --guard` | PASS, Claude Code 2.1.348, 16 Dec 2026: the Edit of the original was denied, the file unchanged |
| `live-agent-check codex` | not run: no usable model on the test account |
| Cursor, Copilot | not run: no live script yet |

The bar from the plan is three agents live-verified (Claude Code, Codex, Cursor). Today it is one. Add a PASS line
when someone with the other agents runs the check.
