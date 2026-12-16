## Porting an Angular app to React (rewrite-anything pack `angular-to-react`)

Paste this block into your project's `AGENTS.md` / `CLAUDE.md` / Cursor rules / Codex instructions.

- Method: follow `packs/angular-to-react/SKILL.md`. The pack is experimental and has no proof yet, so it is not in the npm
  package: copy the folder from https://github.com/farisbasha/rewrite-anything/tree/main/packs/angular-to-react into your repo.
- Do not edit the Angular app; it is the reference.
- List routes and states, write a flow file, capture the original with `rwa web capture` at a phone and a desktop size, port one
  route at a time, capture the port with the same flow, then run `rwa web compare` (structure) and `--pixel` (replica).
- A state is done only when the compare prints PASS. Never edit tolerances or add ignore rules to make a state pass.
- Report what the check does not cover: behaviour, scrolling, hover, animations, other browsers. Say that this pack has not been
  proven on a real port yet.
