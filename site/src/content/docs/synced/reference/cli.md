---
title: CLI reference
slug: reference/cli
description: Every rwa command and flag, generated from the CLI help of this build.
sidebar:
  order: 1
---

Generated from `rwa --help` of rewrite-anything 0.3.0-alpha.2 when the site is built. The binary is `rewrite-anything`; `rwa` is its short alias.

```text
rewrite-anything 0.3.0-alpha.2 (alias: rwa): rewrite an app with any agent, then prove it still works the same.
App mode (iOS, Android, web), API mode, upgrade checks and RewriteBench (pre-release).

Usage
  rwa detect [dir] [--json] [--to <target>] [--detector <command>]
                                          every project in a folder: language, framework, kind (mobile/web/backend/
                                          library), build/run/test commands, ports, database, auth, with evidence;
                                          monorepos (workspaces, turbo/nx, compose) included; then the plan: targets,
                                          packs and their status, mode (app/api/web), exact next commands. Reads files only
  rwa validate <file>... [--dir <root>] [--json]
                                          check a migration file your agent wrote (plan.json, mapping.json,
                                          discovery.json, journal.jsonl, ...) by its schema field: schema, quotes,
                                          coverage, mapping rows; every issue has a code, a JSON pointer and a fix
  rwa start [--to <target>] [--pack <id>] [--approvals human|auto]
                                          open a migration here (the journal, .rewrite-anything/detect.json); then
                                          follow rwa next. --check: run the original from discovery.json, wait until
                                          it answers, stop it, record its fingerprint (gates G2, G3)
  rwa next [--json] [--unit <id>]         the one step to do now: phase, unit, action, rules, the file to produce and
                                          the check that decides it (rewrite-anything/next@0 with --json)
  rwa claim <unit> [--as <name>]          take a unit (parallel agents never share one; a second claim exits 1)
  rwa release <unit> [--as <name>]        give a claimed unit back
  rwa block <unit> --reason "<why>"       the honest exit when a unit cannot pass; it goes to the person (--undo reopens)
  rwa approve plan                        a person approves plan.json as it is now (gate G7); approvals: human
                                          needs a terminal, auto is recorded as not approved by a person
  rwa judge lock                          end of scaffold: prove the rig on both sides (start, seed, one unit,
                                          noise floor; gates G8 G9 G10 G5), then lock the judge config (G6)
  rwa judge relock --reason "<why>"       accept a judge-config change that removes, edits, loosens or masks (a person
                                          decides, like the plan); logged, printed on the board, passed units go stale
  rwa waiver propose --unit <u> --finding <id> --reason "<why>" [--match <text>]
                                          ask to accept one difference; the unit waits until a person runs
  rwa waiver approve|reject <id>          ... this; rwa waiver list shows every waiver with who decided (or auto)
  rwa prove <unit>...|--all               in a migration: prove plan units on fresh captures of both sides, refuse a
                                          changed original or judge config, record the run in the journal
  rwa rules --for-step | show <id> | lint [paths] | add | export | upgrade
                                          the rules engine: the rules for the current step (rwa next prints them),
                                          one rule in full, lint rule files, record a local rule with its run
  rwa signoff [--json]                    the last phase: every unit passed and fresh or an exception, no pending
                                          waiver, COVERAGE.md, a full fresh re-run, held-out probes (API, seed drawn
                                          now); writes .rewrite-anything/handover.json and HANDOVER.md (G18-G22)
  rwa status [--verify] [--json|--md|--html] [--dir <root>]
                                          where the migration stands: phase, gates, every unit's state, waivers,
                                          problems; derived from the journal (state.json is rebuilt). --verify
                                          replays the hash chain and checks the prove records; --md / --html
                                          write the board to .rewrite-anything/BOARD.md / BOARD.html
  rwa assess [dir] [--json|--md] [--svg <file>]
                                          zero-build portability card: framework, size, risks, effort, packs
  rwa routes [dir] [--json|--openapi|--requests] [--framework <id>]
                                          pages, API routes (per verb), server actions, middleware, data layer, auth
                                          for Next.js and React web apps; --openapi / --requests feed the API corpus
  rwa doctor [--device <name|udid>]       check Xcode, simulator, Maestro, ffmpeg
             [--platform android]               Android: adb and a connected device
  rwa inventory [dir] [--out <dir>]       routes, deep links, native modules, port order
                      [--init]                  also write a starter rewrite-anything.config.json
  rwa capture [screen...] [--build]       capture the original app's screens (references)
                    [--refresh]                 recapture even if today's reference exists
  rwa prove <screen...|--all>            build + capture the native screen, diff it
                   [--frames|--no-frames]       element frames: always / never (default: on pixel pass)
                   [--no-build] [--refresh]
  rwa prove api [--config <file>]        API mode (alpha): replay one corpus on OLD and NEW backends, diff
                 [--out <dir>] [--fail-on high|medium|low|none]   responses, DB state, side effects, access
                 [--no-probes] [--noise-runs <n>] [--plan]        exit 0 match, 2 differences, 1 error
  rwa prove --noise-floor [screen...|--all]
                [--captures <n>] [--offline]  capture the original n times (default 3), compare it with itself,
                                              derive per-mode thresholds; --offline uses recorded captures only
  rwa upgrade [--config <file>] [--out <dir>] [--fail-on high|medium|low|none] [--plan]
                                          upgrade check (alpha, API): the same service before and after a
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
  rwa flows check <flow.yaml...>          parse Maestro flows, list their checkpoints ("- takeScreenshot: <name>")
  rwa flows run <flow.yaml...> [--config f] [--out dir] [--no-build] [--only original|native]
                                          run each flow on the original and the port, capture screen + element tree
                                          at every checkpoint, compare per checkpoint ("flow match")
  rwa flows compare <dir> [--report <proof-report>] [--json]
                                          compare captures of an earlier run; --report adds the optional flows block;
                                          exit 2 on a difference, 1 when a flow does not run on the original
  rwa a11y [dir] [--config f] [--report <proof-report>] [--out <dir>] [--json]
                                          compare accessibility trees of original and port (labels, hints, states, tree
                                          order, hit targets, contrast); findings with fix hints; --report adds the
                                          optional a11y block; exit 2 when a screen has a regression
  rwa conformance importer|db-adapter|sink|normaliser|driver|detector [--source f] [--golden f] [--options f] [--queries f] [--json] -- <command>
                                          run an external command adapter against the fixtures, print a pass/fail table
                                          (exit 2 on a failure); protocol: docs/contributing/adapters.md
  rwa conformance [id...] [--fixture <dir>] [--out <dir>] [--compare <dir>] [--json|--md]
                                          plant defects in recorded inputs of each comparator (a11y, ...), report its
                                          catch and false-alarm rate; --compare checks the committed tables; exit 2 on drift
  rwa matrix plan|run|report [screen...] [--config f] [--variant id,id] [--report <proof-report>] [--out dir]
                                          appearance matrix: the same screens in light/dark, text sizes (x1.0, x1.3,
                                          x2.0) and languages (en, ar, right-to-left); config "matrix"; plan prints the
                                          variants and device commands, run does one proof pass per variant, the
                                          report groups results by variant (optional variants block)
  rwa waivers audit [--config f] [--report f] [--strict] [--json|--md]
                                          list every waiver, mask, offset and tolerance the proof relies on;
                                          exit 1 when one has no (or a placeholder) justification
  rwa seed                                run the config's seed hook (same data in both apps)
  rwa report [--no-gif]                   HTML proof board + red-to-green GIF
  rwa report both <ios-dir> <android-dir> [--out <dir>] [--device <name>]
                                          both-natives board from an iOS and an Android board
  rwa report validate <file>              check a proof report (v0) against the schema
  rwa report convert <board.json>         turn a board.json into a v0 report [--out f] [--config f] [--env k=v]
  rwa ci check <report> [--fail-on high|medium|any|none] [--out comment.md] [--tag t] [--board-url u] [--json]
                                          validate + summarise a report, write the PR comment body;
                                          exit 2 when it fails the threshold (used by the GitHub Action)
  rwa ci evidence --base <dir> --head <dir> [--out comment.md] [--ledger <dir>] [--json]
                                          what a pull request changes about the proof: packs and their status, waivers,
                                          thresholds, committed verdicts, the judge self-test (reads both trees as data)
  rwa badge <report> [--out <dir>] [--name <base>] [--label <text>]
                                          write a match badge (SVG + shields.io endpoint JSON)
  rwa pack check [path|--all] [--strict] [--ledger <dir>]
                                          check a community pack: schema, files, links, style; its status is
                                          computed from the proof ledger, never from pack.yaml
  rwa pack ready <pack-id|path>           everything a pack pull request needs, each open item with the command that fixes it
                                          (checker, stale generated files, proof folder contract, report, changelog fragment)
  rwa pr ready [file...] [--base <ref>] [--type <id>] [--no-run] [--no-changelog "<reason>"]
                                          everything a pull request to this repository needs, any contribution type: names
                                          the type (harness/contrib/types.yaml), checks scope and never-list, generated
                                          files, changelog, runs its checks, prints the pull request body
  rwa pack catalog [--out <file>] [--check] [--ledger <dir>]
                                          print the pack catalog (Markdown), or write it to --out
  rwa ledger pull|list|show|verify|add    the proof ledger (the proofs branch): fetch it, list entries, read one pack's
                                          history, verify hashes (--attest: and GitHub attestations); add is the
                                          publish workflow's step
  rwa new pack <from>-to-<to> [--mode app|api] [--maintainer <handle>]
                                          scaffold a community pack in packs/
  rwa new proof <pack-id> [--from <examples folder>]
                                          scaffold examples/api-<id>/ for an API pack: copies the gold proof folder, rewrites
                                          container prefix, network, image, config name and picks two free host ports
  rwa new web-proof <pack-id> <name>
                                          scaffold packs/<pack-id>/examples/<name>/ for a web-to-web pair: manifest, build
                                          scripts, flow, gate.sh, README (docs/web-proofs.md)
  rwa new stack <framework-id>            scaffold a stack playbook in stacks/<id>/ (DISCOVER, LEAVING, ARRIVING)
  rwa new profile <framework> [--mode app|api]
                                          scaffold a framework profile (code) in src/modes/
  rwa new importer|db-adapter|sink|normaliser|detector <id> [--builtin]
                                          scaffold an adapter (API-mode importer, database, sink or normaliser; or a stack detector): a
                                          command adapter in ./<id>/ (any language, proven by rwa conformance) or, with
                                          --builtin, a registered TypeScript one in the repo
  rwa docs check [--dir <repo>] [--json]  check Markdown links, anchors and repo paths named in contributor docs
  rwa poster <pack> [--theme dark|light] [--out f.svg] [--size 1280x640]
                                          poster of a pack (.svg or .png), numbers read from its proof report (needs a checkout + npm ci in brand/)
  rwa web capture <url|dir> --flow <f>    screenshots + element trees of a web app at phone size (rwa web -h)
  rwa init [--agent claude|cursor|codex|copilot|all] [--pack <id,...>] [--dir <project>] [--dry-run] [--force]
                                          write agent instructions, skills and MCP config into your project
                                          (never overwrites your files: marked sections, merged JSON); the
                                          instructions are the kernel (harness/kernel.md), the rest comes from rwa next
  rwa init --agent claude --guard [--original <dir,...>]
                                          Claude Code: deny edits to the original, judge.lock and the journal
  rwa init --auto [stack-dir] [--to <target>] [--from-discovery <file>] [--agent ...] [--dir <project>] [--dry-run] [--force] [--json]
                                          zero setup: detect the stack, write rewrite-anything.config.json for it (api:
                                          start/reset/ports, corpus, database skeleton; app: screens; web: flow file) and
                                          the agent files; prints every guess with its confidence; keeps your edits.
                                          --from-discovery: use the discovery.json your agent wrote instead (routes become the corpus)
  rwa agents sync [--check]               regenerate the Claude Code plugin, marketplace, llms-full.txt and the contributor
                                          files (AGENTS.md, CLAUDE.md, Cursor, Copilot, marked blocks) (repo only)
  rwa mcp                                 MCP server on stdio: detect, plan, init_auto, assess, inventory, prove_app,
                                          prove_api, report_summary, pack_list, pack_show, waivers_audit (docs/agents.md)
  rwa shutdown                            shut the simulator down (Android: restore night mode, font, demo mode)

Options
  --config <file>   path to rewrite-anything.config.json (default: search upwards)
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

  rwa web compare <original-dir> <port-dir> --pixel [--noise <dirA>,<dirB>]... [--device <profile>] [--state a,b] [--out <file>] [--diff-dir <dir>]
                                          replica check for web-to-web pairs captured by the same browser: pixel match of
                                          <name>.png (ink match, largest diff cluster, flat-surface colour). The number of
                                          differing pixels allowed is the worst difference between two captures of the
                                          ORIGINAL (--noise): a clean original means 0 px. Without --noise the default
                                          thresholds judge and the report says the floor was not measured.
      [--max-diff-px <n> --justification "<why>"]   explicit budget; looser than the measured floor needs the justification
      [--config <file>]                             reads web.pixelBudget and the web-pixel-budget waiver from a config
      [--tolerant]                                  default thresholds only, no budget (the native replica rule)
  rwa web compare <original-dir> <port-dir> [--state a,b] [--ignore <text>]... [--noise <dirA>,<dirB>]... [--out <file>] [--json]
                                          structural match of each state (<name>.tree.json + <name>.png in both folders)
Exit code 0 = every state passes, 1 = at least one state fails.

  rwa web report <out-dir> --flow <flow.json> --title <text> --from <framework> --to <framework> [--tool name=version]... [--out proof-report.v0.json]
                                          folds the structural and pixel results of every <out-dir>/<device>/ (written by
                                          the two compares above) into one proof report v0, the format of the proof ledger

Every state starts from a fresh page load, so states never depend on each other. The clock is frozen,
Math.random is seeded and animations are off unless --no-deterministic is given.
```

## Exit codes

`0` pass (everything matches), `1` error or failed check, `2` differences found (`rwa prove api`, `rwa selftest`). Pack and docs checks exit `1` on problems.
