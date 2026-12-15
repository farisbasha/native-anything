## Porting a React Native / Expo app to Flutter (rewrite-anything pack `expo-to-flutter`)

Paste this block into your project's `AGENTS.md` / `CLAUDE.md` / Cursor rules / Codex instructions.

- Method: follow `packs/expo-to-flutter/SKILL.md`. The pack is experimental, so it is not in the npm package: copy the folder
  from https://github.com/farisbasha/rewrite-anything/tree/main/packs/expo-to-flutter into your repo.
- Run `rwa doctor --platform android` first, then `rwa inventory <rn-app> --init` and set `"platform": "android"`.
- Port ONE screen at a time. A screen is done only when `rwa parity <screen>` prints PASS. Never decide that yourself,
  and never edit thresholds, masks or flats to make a screen pass.
- Do not edit the React Native app; it is the reference.
- Do not build Flutter on a small machine: use the `flutter-build.yml` workflow or a build host, then download the APK.
- Keep the accessibility tree on (`SemanticsBinding.instance.ensureSemantics()`) and mirror RN's labels, or the frame check cannot see your widgets.
- Keep `MAPPING.md` next to the Flutter app. Text boxes, layout traps and evidence: `mappings/text-and-fonts.md`, `mappings/layout-rules.md`.
