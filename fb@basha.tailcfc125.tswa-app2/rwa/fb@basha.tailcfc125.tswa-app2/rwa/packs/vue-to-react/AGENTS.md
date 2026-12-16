## Porting a Vue 3 app to React (rewrite-anything pack `vue-to-react`)

Paste this block into your project's `AGENTS.md` / `CLAUDE.md` / Cursor rules / Codex instructions.

- Method: follow `packs/vue-to-react/SKILL.md`. The pack is experimental, so it is not in the npm package: copy the folder
  from https://github.com/farisbasha/rewrite-anything/tree/main/packs/vue-to-react into your repo.
- Do not edit the Vue app; it is the reference. Copy its global CSS and `public/` unchanged.
- List the routes and the states, write a flow file, capture the original with `rwa web capture` at a phone and a desktop size,
  port one route at a time, capture the port with the same flow, then run `rwa web compare` (structure) and
  `rwa web compare --pixel` (replica).
- A state is done only when the compare prints PASS. Never edit tolerances or add ignore rules to make a state pass.
- Keep accessible names, including the ones the Vue code produced by accident (`mappings/what-the-check-sees.md`).
- What the check covers and misses: `packs/vue-to-react/SKILL.md`. Rules: `mappings/`.
