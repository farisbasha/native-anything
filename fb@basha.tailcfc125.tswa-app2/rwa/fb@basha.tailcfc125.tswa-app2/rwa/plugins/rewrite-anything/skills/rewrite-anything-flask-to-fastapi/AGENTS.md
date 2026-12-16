## Flask to FastAPI (rewrite-anything pack `flask-to-fastapi`)

Paste this block into your project's `AGENTS.md` / `CLAUDE.md` / Cursor rules / Codex instructions.

- Method: follow `packs/flask-to-fastapi/SKILL.md`.
- Run `rwa doctor` first.
- Keep the database schema; port ONE endpoint at a time; reproduce the original's error pages before improving them.
- An endpoint is done when `rwa parity api` shows no finding for it and its database rows match.
- Do not edit the original; it is the reference. Never waive a difference between the two sides.
- Read `mappings/concepts.md` and `mappings/behaviour-to-keep.md` before the first endpoint.
