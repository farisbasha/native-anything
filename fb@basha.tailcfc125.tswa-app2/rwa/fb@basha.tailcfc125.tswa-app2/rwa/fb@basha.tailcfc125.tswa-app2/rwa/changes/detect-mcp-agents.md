---
type: feature
---
MCP tools `detect`, `plan` and `init_auto`; the `rwa-loop` skill and the agent instructions written by `rwa init` now start with "detect, confirm the stack and target with the user, init --auto". `rwa init --auto` keeps the parts of other monorepo stacks in one config, quotes folder names with spaces, warns that the reset command erases the original's database, and no longer passes Laravel's `--force`; the plan's `rwa inventory` step writes into `.rewrite-anything/`. New fixtures for the PHP, Rust and Swift package fallbacks and nested Xcode targets. `rwa detect <dir>` plan commands start with `cd <dir>` when the scanned folder is not the current one; web flow state names are unique.
