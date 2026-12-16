## Porting a React web app to Expo (rewrite-anything pack `react-web-to-expo`)

Paste this block into your project's `AGENTS.md` / `CLAUDE.md` / Cursor rules / Codex instructions.

- Method: follow `packs/react-web-to-expo/SKILL.md`. The pack is experimental, so it is not in the npm
  package: copy the folder from https://github.com/farisbasha/rewrite-anything/tree/main/packs/react-web-to-expo
  into your repo.
- Do not edit the web app; it is the reference.
- Capture the original with `rwa web capture`, port one state at a time, capture the port with the
  same flow, and compare with `rwa web compare`. A state is done only when it prints PASS.
- Never edit tolerances or add ignore rules to make a state pass. Give every control the accessible
  name it has on the web.
- What the check covers and misses: `packs/react-web-to-expo/SKILL.md`. Rules: `mappings/`.
