---
title: CLI reference
slug: reference/cli
description: Every rwa command and flag, generated from the CLI help of this build.
sidebar:
  order: 1
---

Generated from `rwa --help` of rewrite-anything 0.2.0-alpha.2 when the site is built. The binary is `rewrite-anything`; `rwa` and the old `nativeany` are aliases.

```text
rewrite-anything 0.2.0-alpha.1 (alias: rwa, nativeany): rewrite an app with any agent, then prove it still works the same.
App mode today: React Native / Expo to SwiftUI, one verified screen at a time (pre-release).

Usage
  rwa assess [dir] [--json|--md] [--svg <file>]
                                          zero-build portability card: framework, size, risks, effort, packs
  rwa routes [dir] [--json|--openapi|--requests] [--framework <id>]
                                          pages, API routes (per verb), server actions, middleware, data layer, auth
                                          for Next.js and React web apps; --openapi / --requests feed the API corpus
  rwa doctor [--device <name|udid>]       check Xcode, simulator, Maestro, ffmpeg
             [--platform android]               Android: adb and a connected device
  rwa inventory [dir] [--out <dir>]       routes, deep links, native modules, port order
                      [--init]                  also write a starter nativeany.config.json
  rwa capture [screen...] [--build]       capture the original app's screens (references)
                    [--refresh]                 recapture even if today's reference exists
  rwa parity <screen...|--all>            build + capture the native screen, diff it
                   [--frames|--no-frames]       element frames: always / never (default: on pixel pass)
                   [--no-build] [--refresh]
  rwa parity api [--config <file>]        API mode (alpha): replay one corpus on OLD and NEW backends, diff
                 [--out <dir>] [--fail-on high|medium|low|none]   responses, DB state, side effects, access
                 [--no-probes] [--noise-runs <n>] [--plan]        exit 0 parity, 2 differences, 1 error
  rwa parity --noise-floor [screen...|--all]
                [--captures <n>] [--offline]  capture the original n times (default 3), compare it with itself,
                                              derive per-mode thresholds; --offline uses recorded captures only
  rwa upgrade [--config <file>] [--out <dir>] [--fail-on high|medium|low|none] [--plan]
                                          upgrade parity (alpha, API): the same service before and after a
                                          framework upgrade, OLD = before, NEW = after (rewrite-anything.upgrade.json)
  rwa bench list                          task cards (source pinned, target stack, budget)
  rwa bench show <task>                   the card, human readable
  rwa bench kit <task> --out <dir>        agent workspace: brief, pinned inputs, reference rig, visible config (no holdout code)
  rwa bench run <task> --submission <dir> --seed <s> | --seed-file <f>   [--round <name>] [--trust scripted|self-reported|maintainer-run]
                [--out <dir>] [--result <file.json>] [--keep-report]     build reference + submission in Docker, score both suites
  rwa bench commit [--seed <s> | --seed-file <f>]   print the sha256 commitment of a seed (publish it before a round)
  rwa bench leaderboard [--results <dir>] [--out <dir>] [--bench <dir>]   results -> leaderboard.json + static page
  rwa selftest [--fixture <dir>] [--out <dir>] [--json|--md] [--svg f] [--min-catch <%>] [--compare <selftest.json>] [--docs a.md,b.md]
                                          plant ~27 defects in recorded captures, report the judge's catch rate
                                          (default fixture: examples/streakly-swiftui/trust); exit 2 on regressions
  rwa waivers audit [--config f] [--report f] [--strict] [--json|--md]
                                          list every waiver, mask, offset and tolerance the proof relies on;
                                          exit 1 when one has no (or a placeholder) justification
  rwa seed                                run the config's seed hook (same data in both apps)
  rwa report [--no-gif]                   HTML parity board + red-to-green GIF
  rwa report both <ios-dir> <android-dir> [--out <dir>] [--device <name>]
                                          both-natives board from an iOS and an Android board
  rwa report validate <file>              check a parity report (v0) against the schema
  rwa report convert <board.json>         turn a board.json into a v0 report [--out f] [--config f] [--env k=v]
  rwa ci check <report> [--fail-on high|medium|any|none] [--out comment.md] [--tag t] [--board-url u] [--json]
                                          validate + summarise a report, write the PR comment body;
                                          exit 2 when it fails the threshold (used by the GitHub Action)
  rwa badge <report> [--out <dir>] [--name <base>] [--label <text>]
                                          write a parity badge (SVG + shields.io endpoint JSON)
  rwa pack check [path|--all] [--strict]  check a community pack: schema, files, links, style, status
  rwa pack catalog [--out <file>] [--check]
                                          print the pack catalog (Markdown), or write it to --out
  rwa new pack <from>-to-<to> [--mode app|api] [--maintainer <handle>]
                                          scaffold a community pack in packs/
  rwa new profile <framework> [--mode app|api]
                                          scaffold a framework profile (code) in src/modes/
  rwa docs check [--dir <repo>] [--json]  check Markdown links, anchors and repo paths named in contributor docs
  rwa poster <pack> [--theme dark|light] [--out f.svg] [--size 1280x640]
                                          poster of a pack (.svg or .png), numbers read from its proof report (needs a checkout + npm ci in brand/)
  rwa web capture <url|dir> --flow <f>    screenshots + element trees of a web app at phone size (rwa web -h)
  rwa init [--agent claude|cursor|codex|copilot|all] [--pack <id,...>] [--dir <project>] [--dry-run] [--force]
                                          write agent instructions, skills and MCP config into your project
                                          (never overwrites your files: marked sections, merged JSON)
  rwa agents sync [--check]               regenerate the Claude Code plugin, marketplace and llms-full.txt (repo only)
  rwa mcp                                 MCP server on stdio: assess, inventory, parity_app, parity_api, report_summary,
                                          pack_list, pack_show, waivers_audit (docs/agents.md)
  rwa shutdown                            shut the simulator down (Android: restore night mode, font, demo mode)

Options
  --config <file>   path to nativeany.config.json (default: search upwards)
  --json            machine-readable output where supported
  -q, --quiet       less progress output
  -h, --help        this help
  -v, --version     version

Docs: https://github.com/farisbasha/rewrite-anything
```

## Web driver

```text
rwa web: capture and compare web apps (headless Chrome, phone viewport)

Usage
  rwa web capture <url|built-app-dir> --flow <flow.json> [--out <dir>] [--device galaxy-a22-5g|iphone-16]
                                          one screenshot + element tree per state in the flow
Flow file: { "start": "/", "states": [ { "name": "home" }, { "name": "daily", "actions": [ { "tap": "Start" } ] } ] }
Actions: { "tap": "<text>" } | { "type": { "selector": "<css>", "text": "<s>" } } | { "goto": "/path" } | { "wait": <ms> }

  rwa web compare <original-dir> <port-dir> [--state a,b] [--ignore <text>]... [--noise <dirA>,<dirB>]... [--out <file>] [--json]
                                          structural parity of each state (<name>.tree.json + <name>.png in both folders)
Exit code 0 = every state passes, 1 = at least one state fails.

Every state starts from a fresh page load, so states never depend on each other. The clock is frozen,
Math.random is seeded and animations are off unless --no-deterministic is given.
```

## Exit codes

`0` pass or parity, `1` error or failed check, `2` differences found (`rwa parity api`, `rwa selftest`). Pack and docs checks exit `1` on problems.
