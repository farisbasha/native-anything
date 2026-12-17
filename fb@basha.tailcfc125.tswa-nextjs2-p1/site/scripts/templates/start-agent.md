---
title: Use it with your coding agent
description: Set up rewrite-anything for Claude Code, Cursor, Codex or Copilot in five minutes, and see which of them have been checked end to end.
slug: start/agent
sidebar:
  order: 3
---

Your coding agent does the migration. rewrite-anything tells it what to do next and decides, with scripts, whether each step is finished. No model is part of the verdict.

## 1. Set up (one minute)

In the project you are migrating, with Node.js 20 or newer:

```sh
npx rewrite-anything init --agent claude      # or cursor | codex | copilot | all
```

`init` writes the ten short kernel rules into a file you own (`CLAUDE.md`, `AGENTS.md`, a Cursor rule or `.github/copilot-instructions.md`), the `rwa-loop` skill and one MCP server entry. It never overwrites your own text; `--dry-run` shows what would change.

## 2. Open the migration

```sh
npx rewrite-anything start
```

It detects your stack and opens the migration in `.rewrite-anything/`. If a [verified migration](@BASE@/migrations/) matches your pair, add `--pack <id>` to `init` to copy its method into the project.

## 3. Hand over

Tell the agent: *"Port this to the new framework with rewrite-anything. Follow `rwa next`."* It runs `rwa next`, does the one step it names, and runs it again. A unit is done only when `rwa prove <unit>` prints PASS. Approving the plan, a waiver or a judge relock is always your decision: `rwa next` says so and the agent has to ask you.

A new session, or a different agent, runs `rwa next` and continues at the right step, because the state lives in `.rewrite-anything/`, not in the chat.

## Which agents have been checked

Setup is the same shape for every agent. What differs is how much has been verified end to end, and the table says so plainly. Only Claude Code has a live check; the rest are proven on the server side only.

@@AGENTS_TABLE@@

The tools the MCP server offers, the Claude Code plugin and the smoke test are on the [agents page](@BASE@/agents/).

## Next

- [What the loop does at each step](@BASE@/harness/how-it-works/)
- [Every command](@BASE@/harness/loop/)
- [Does this make agents better? The evals, including the ones that showed no effect](@BASE@/evidence/)
