## Porting an Angular app to React (rewrite-anything pack `angular-to-react`)

Paste this block into your project's `AGENTS.md` / `CLAUDE.md` / Cursor rules / Codex instructions.

- Method: follow `packs/angular-to-react/SKILL.md`.
- Do not edit the Angular app; it is the reference.
- List routes and states, write a flow file, capture the original with `rwa web capture` at a phone and a desktop size, port one
  route at a time, capture the port with the same flow, then run `rwa web compare` (structure) and `--pixel` (replica).
- A state is done only when the compare prints PASS. Pass the original's two captures as `--noise` so the pixel budget is its own
  noise (0 px when clean). Never edit tolerances or add ignore rules to make a state pass.
- Keep the Angular host elements and write each text with the spaces and text nodes of the template
  (`packs/angular-to-react/mappings/what-the-check-sees.md`).
- Report what the check does not cover: behaviour, scrolling, hover, animations, other browsers. Say that the pack was proven on
  one sample (the Angular RealWorld app), not on yours.
