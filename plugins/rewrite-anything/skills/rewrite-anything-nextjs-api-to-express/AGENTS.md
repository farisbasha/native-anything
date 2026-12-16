## Moving a Next.js backend to Express (rewrite-anything pack `nextjs-api-to-express`)

Paste this block into your project's `AGENTS.md` / `CLAUDE.md` / Cursor rules / Codex instructions.

- Method: follow `packs/nextjs-api-to-express/SKILL.md`. The pack is experimental, so it is not in the npm
  package: copy the folder from https://github.com/farisbasha/rewrite-anything/tree/main/packs/nextjs-api-to-express.
- Do not edit the Next.js app; it is the reference. Keep the database schema and the session cookie format.
- Port one route folder at a time. Replay with `rwa parity api`, read `findings.json`, fix the new service, repeat.
- Keep odd behaviour of the original (mark it `sic`) and report it. Do not fix it silently.
- Never waive a status, body or database difference. A waiver needs a written reason.
- What the check covers and misses: `SKILL.md`. Rules: `mappings/`.
