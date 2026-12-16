## Porting a React Native / Expo app to Jetpack Compose (rewrite-anything pack `expo-to-compose`)

Paste this block into your project's `AGENTS.md` / `CLAUDE.md` / Cursor rules / Codex instructions.

- Method: follow `packs/expo-to-compose/SKILL.md`. The pack is experimental, so it is not in the npm
  package: copy the folder from https://github.com/farisbasha/rewrite-anything/tree/main/packs/expo-to-compose
  into your repo.
- Run `rwa doctor --platform android` first, then `rwa inventory <rn-app> --init` and set `"platform": "android"`.
- Port ONE screen at a time. A screen is done only when `rwa parity <screen>` prints PASS.
  Never decide that yourself, and never edit thresholds, masks or flats to make a screen pass.
- Do not edit the React Native app; it is the reference.
- The device is shared: `rwa parity` changes night mode, font scale and demo mode; `rwa shutdown` restores them.
- Keep `MAPPING.md` next to the native app (template: `mappings/mapping-file-template.md`).
- Build screens from `snippets/RNLayout.kt`, `RNText.kt`, `RNTextInput.kt` (copy them first), not plain
  `Column`/`Row`/`Text`: they keep Yoga's float sizes and pixel snapping and call RN's text engine. No density tricks,
  no per-screen nudges.
- Layout traps and their evidence: `mappings/layout-rules.md`. Navigation and state:
  `mappings/navigation-and-state.md`. Seeding the same data in both apps: `checklists/fixtures.md`.
