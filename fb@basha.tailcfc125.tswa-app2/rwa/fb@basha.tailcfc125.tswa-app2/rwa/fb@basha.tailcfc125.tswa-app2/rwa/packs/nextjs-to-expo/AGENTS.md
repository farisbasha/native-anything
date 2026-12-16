## Porting a Next.js (App Router) front end to Expo (rewrite-anything pack `nextjs-to-expo`)

Paste this block into your project's `AGENTS.md` / `CLAUDE.md` / Cursor rules / Codex instructions.

- Method: follow `packs/nextjs-to-expo/SKILL.md`. The pack is experimental, so it is not in the npm package:
  copy the folder from https://github.com/farisbasha/rewrite-anything/tree/main/packs/nextjs-to-expo into your repo.
- Do not edit the Next.js app; it is the reference. Its server code (server components, server actions, route
  handlers, middleware) does not run on a phone: move it behind an API first, then port the pages.
- Capture the original with `rwa web capture` (a flow can log in), port one state at a time, capture the port with the
  same flow on the phone, and compare with `rwa web compare`. A state is done only when it prints PASS.
- Never edit tolerances or add ignore rules to make a state pass. Same seeded data on both sides, always.
- Check first whether the original's stylesheet still loads: a missing CSS file means the original renders unstyled,
  and the port must match what is drawn, not what the CSS was meant to draw (`mappings/styling.md`).
- What the check covers and misses: `packs/nextjs-to-expo/SKILL.md`. Rules: `mappings/`.
