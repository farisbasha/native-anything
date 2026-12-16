## Rewriting with rewrite-anything

This project uses [rewrite-anything](https://github.com/farisbasha/rewrite-anything) (`rwa`) to prove that a rewrite
or port behaves like the original. **A script decides PASS or FAIL, never you.**

Two equivalent ways to call it: the MCP server `rewrite-anything` (tools `detect`, `playbook`, `plan`, `init_auto`, `assess`,
`inventory`, `parity_app`, `parity_api`, `report_summary`, `pack_list`, `pack_show`, `waivers_audit`) or the CLI
(`npx rewrite-anything <command>`). Prefer the MCP tools when they are connected: their output is compact and sorted for you.

### Setup (zero manual steps)

1. `detect` the repository (CLI: `rwa detect`): every app and service, its language, framework, commands, ports,
   database and the evidence. It is a fast hint: read `playbook <frameworkId>` (CLI: `stacks/<id>/DISCOVER.md`), find
   how the original really runs, resets, seeds and signs in and every route, and write `.rewrite-anything/discovery.json`
   with a file and a short quote for each claim; `rwa validate` it until it has no error. Tell the user what you found
   and **confirm the stack and the target** before writing anything.
2. `plan` (with `to` once chosen): the packs for the pair, the proof mode (app, api, web) and the exact next commands.
3. `init_auto` with `fromDiscovery` (CLI: `rwa init --auto --from-discovery .rewrite-anything/discovery.json --to <target>`): writes `rewrite-anything.config.json` and lists what is
   left to fill (the port's start command, natural keys of tables...). Fill those; never invent values you could not check.
   Its `reset` command erases the database the original points at: confirm it is a disposable copy before a parity run.

### The loop (one screen or one endpoint at a time)

1. `assess` the project, then `pack_list` / `pack_show <id>` for the pair you are doing (method, mappings, checklists).
2. `inventory` (React Native / Expo apps) gives the route list and a port order. Start with the easiest screen.
3. Port ONE screen (app mode) or one group of endpoints (API mode).
4. Run `parity_app <screen>` or `parity_api` (CLI: `rwa parity <screen>` / `rwa parity api`).
5. `report_summary`: fix the FIRST finding (they are sorted by severity, each has a fix hint), then go to 4.
6. Stop only when the result is PASS. Then `waivers_audit`, then the next screen.

### Rules that keep the proof honest

- The original app and the OLD backend are the reference. Read them; never edit them.
- Never change thresholds, masks, flats, waivers or tolerances to make something pass. A mask is allowed only for
  content that differs by nature (clock, live date) and must be listed in the config with a reason.
- Never mark a screen done on your own judgement. `pass` from `parity_app` / `parity_api` is the only definition of done.
- Same data on both sides (seed hook for the app, the same corpus for the API). Never compare a seeded screen with an empty one.
- If something cannot reach PASS, leave it as is, write down why, and tell the user. Do not hide the difference.
- Keep `MAPPING.md` next to the new code: every original file to its new file, every layout rule used.

### What is supported today (do not promise more)

- App mode: React Native / Expo to SwiftUI on the iOS simulator (macOS, Xcode, Maestro). Android (Jetpack Compose) is alpha, measured on one device.
- Web to Expo: structural check, experimental (`rwa web capture` / `rwa web compare`).
- API mode (alpha): replays one request corpus on OLD and NEW backends and diffs responses, database state, side effects and access rules.
- Run `rwa doctor` first (app mode) and fix every FAIL line. Docs: https://github.com/farisbasha/rewrite-anything
