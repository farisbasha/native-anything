## Spring Boot to NestJS (rewrite-anything pack `spring-to-nestjs`)

Paste this block into your project's `AGENTS.md` / `CLAUDE.md` / Cursor rules / Codex instructions.

- Method: follow `packs/spring-to-nestjs/SKILL.md`.
- Run `rwa doctor` first.
- Keep the schema and the SQL; port the HTTP layer and the security gate first, then ONE endpoint at a time.
- An endpoint is done when `rwa parity api` shows no finding for it and its database rows match.
- Do not edit the original; it is the reference. Never waive a difference between the two sides.
- Read `mappings/concepts.md` and `mappings/behaviour-to-keep.md` before the first endpoint.
