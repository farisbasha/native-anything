import { readFileSync } from 'node:fs';
import { BENCH_HELP } from './modes/bench/cmd.js';

/** The package version, read from package.json so --version and help never go stale. */
export const VERSION: string = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
).version;

export const HELP = `rewrite-anything ${VERSION} (alias: rwa): rewrite an app with any agent, then prove it still works the same.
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
${BENCH_HELP}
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
  rwa pack done <pack-id> [--base <ref>]  the definition of done of a new pack: pre-registration, port log, report, defects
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
                                          scaffold a community pack in packs/; an id from packs/wanted.yaml fills in its
                                          entry (names, mode, sample application) and names the card to follow first
  rwa wanted [--category c] [--difficulty S|M|L] [--proof web|api|app|gap] [--status s] [--json] [--check]
                                          the catalogue of wanted migrations (packs/wanted.yaml), status computed from the
                                          packs and the proof ledger; --check validates the file (repo only)
  rwa new proof <pack-id> [--from <examples folder>] [--lang ts]
                                          scaffold examples/api-<id>/ for an API pack: copies the gold proof folder, rewrites
                                          container prefix, network, image, config name and picks two free host ports;
                                          --lang ts: Dockerfile.new compiles a TypeScript port (tsc) inside the image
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
  rwa eval list|run|check|canary|report   agent evals with scripted scorers (repository checkout only): run a suite of
                                          evals/ (harness, contrib, discover) N rounds per arm, report mean and spread
                                          (docs/evals.md)
  rwa trust mutate <pack> [--dry-run] [--limit N] [--out docs/trust]
                                          plant realistic porting mistakes in a port's SOURCE (one per run, temp copy), run the pack's
                                          own proof on each, record caught or missed (repository checkout only; docs/trust-source-mutants.md)
  rwa trust render|check                  rewrite / verify docs/trust/source-mutants.md from the committed per-pack JSON files
  rwa new eval-task <id> [--from <task>]  scaffold a user-harness eval task in evals/harness/tasks/<id>/
  rwa docs check [--dir <repo>] [--json]  check Markdown links, anchors and repo paths named in contributor docs
  rwa poster <pack> [--out f.png] [--size 1280x640] [--theme light|dark]
                                          poster of a pack (.png), numbers from the proof ledger (needs a checkout, npm ci in brand/,
                                          Chrome and Node 22 or later)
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

Docs: https://github.com/farisbasha/rewrite-anything`;
