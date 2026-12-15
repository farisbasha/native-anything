## Porting a React Native / Expo app to SwiftUI (rewrite-anything pack `expo-to-swiftui`)

Paste this block into your project's `AGENTS.md` / `CLAUDE.md` / Cursor rules / Codex instructions.

- Method: follow `packs/expo-to-swiftui/SKILL.md`. The pack is experimental, so it is not in the npm
  package: copy the folder from https://github.com/farisbasha/rewrite-anything/tree/main/packs/expo-to-swiftui
  into your repo.
- Run `rwa doctor` first, then `rwa inventory <rn-app> --init`.
- Port ONE screen at a time. A screen is done only when `rwa parity <screen>` prints PASS.
  Never decide that yourself, and never edit thresholds, masks or flats to make a screen pass.
- Do not edit the React Native app; it is the reference.
- Keep `MAPPING.md` next to the native app (template: `mappings/mapping-file-template.md`).
- Layout traps and their evidence: `mappings/layout-rules.md`. Navigation and state:
  `mappings/navigation-and-state.md`. Seeding the same data in both apps: `checklists/fixtures.md`.
