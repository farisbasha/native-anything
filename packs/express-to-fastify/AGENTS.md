## Express to Fastify (rewrite-anything pack `express-to-fastify`)

Paste this block into your project's `AGENTS.md` / `CLAUDE.md` / Cursor rules / Codex instructions.

- Method: follow `packs/express-to-fastify/SKILL.md`.
- Run `rwa doctor` first.
- Port the HTTP layer first and keep the ORM; port ONE endpoint at a time.
- An endpoint is done when `rwa parity api` shows no finding for it and its database rows match.
- Do not edit the original; it is the reference. Never waive a difference between the two sides.
- Read `mappings/concepts.md` and `mappings/behaviour-to-keep.md` before the first endpoint.
