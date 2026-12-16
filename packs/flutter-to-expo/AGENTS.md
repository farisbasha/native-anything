## Porting a Flutter app to Expo (rewrite-anything pack `flutter-to-expo`, experimental)

Paste this block into your project's `AGENTS.md` / `CLAUDE.md` / Cursor rules / Codex instructions.

- Method: follow `packs/flutter-to-expo/SKILL.md`. The pack is experimental and not measured on a Flutter original yet. It is not in the
  npm package: copy the folder from https://github.com/farisbasha/rewrite-anything/tree/main/packs/flutter-to-expo.
- Run `rwa assess <flutter-app>` and `rwa inventory <flutter-app> --init`; read `.rewrite-anything/inventory.md` (router, screens, plugins, port order).
- Port ONE screen at a time. A screen is done only when `rwa parity <screen>` prints PASS. Never edit thresholds, masks or flats to make it pass.
- Do not change the Flutter app's behaviour. Allowed in a scratch copy, and listed in `MAPPING.md`: a deep-link intent filter and `SemanticsBinding.instance.ensureSemantics()`.
- Do not build Flutter on a small machine: use the `flutter-build.yml` workflow or a build host.
- `CustomPaint`, charts and games are drawn, not composed: compare by pixels, report honestly.
