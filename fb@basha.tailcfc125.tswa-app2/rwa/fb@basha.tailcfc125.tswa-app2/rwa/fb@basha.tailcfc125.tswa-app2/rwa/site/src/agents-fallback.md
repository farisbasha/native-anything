---
title: Agents
slug: agents
description: "How coding agents use rewrite-anything: skills, AGENTS.md snippets and the parity loop."
sidebar:
  order: 1
---

rewrite-anything does not write the port. Any agent does: Claude Code, Codex, Cursor or a person. The agent needs two things from us: **the method** and **the verdict**.

## The method: skills and AGENTS.md

Every [pack](/rewrite-anything/packs/) carries a `SKILL.md` (front matter with a name and "use when" description, then the step-by-step method) and a short `AGENTS.md` snippet to paste into your own agent file. For Claude Code:

```sh
git clone --depth 1 https://github.com/farisbasha/rewrite-anything /tmp/rewrite-anything
mkdir -p .claude/skills && cp -R /tmp/rewrite-anything/packs/expo-to-swiftui .claude/skills/
```

For Codex, Cursor and others, point the agent at `packs/<pack>/SKILL.md` or include the pack's `AGENTS.md` snippet. The repository also publishes an [`llms.txt`](https://github.com/farisbasha/rewrite-anything/blob/main/llms.txt) and an `AGENTS.md` for agents working on this repository itself.

## The verdict: the loop

1. `rwa inventory` lists routes, native modules and a port order.
2. The agent ports one unit (a screen, an endpoint group).
3. `rwa parity <screen>` (or `rwa parity api`) prints PASS, CLOSE or FAIL with findings. Each finding has a measured value, a tolerance and a fix hint, for example "native is off by dx=-2.33 pt (aligning fixes 29%)".
4. The agent fixes what the report names and repeats. A unit is done only when the script says PASS. Use `--json` where supported to read results programmatically; API mode also writes `findings.json` for agents.

The agent never decides equivalence: see [concepts](/rewrite-anything/concepts/).

## CI and MCP

A GitHub Action that comments a parity summary on pull requests is documented in the [CI guide](/rewrite-anything/guides/ci/). An MCP server is in development and is not documented here until it is in `main`; this page is replaced by its documentation when it lands.
