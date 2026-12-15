## Rewriting with rewrite-anything

This project uses [rewrite-anything](https://github.com/farisbasha/rewrite-anything) (`rwa`) to prove that a rewrite
or port behaves like the original. **A script decides PASS or FAIL, never you.**

Two equivalent ways to call it: the MCP server `rewrite-anything` (tools `assess`, `inventory`, `parity_app`,
`parity_api`, `report_summary`, `pack_list`, `pack_show`, `waivers_audit`) or the CLI (`npx rewrite-anything <command>`).
Prefer the MCP tools when they are connected: their output is compact and sorted for you.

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
