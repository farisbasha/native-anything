---
type: docs
---
README: the version banner and the Streakly results table are now generated from `package.json` and the committed `board.json` (`node scripts/readme-facts.mjs --write`) and checked by a test, so they cannot go stale. Removed the out-of-date "arrive with the next npm release" line (`rwa mcp` and `rwa init` ship since 0.3.0-alpha.1). The table links its committed report.
