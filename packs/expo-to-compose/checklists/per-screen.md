---
when: phase=port|fix, mode=app
level: should
check: review
evidence: examples/streakly-compose/parity/parity-report.v0.json
---
# Per-screen checklist

- per-screen.01 Read the RN screen and its shared components; list the labelled elements.
- per-screen.02 Build it from `RNView`/`RNText` (same `gap`, `padding`, `margin`, `flex`, `alignItems` as the RN style); no density tricks, no per-screen nudges.
- per-screen.03 Port with the rules in `../mappings/layout-rules.md`; give every element the same label (`contentDescription` or text).
- per-screen.04 `rwa parity <screen>`; fix what the output names (cluster offsets, missing labels); repeat.
- per-screen.05 Add every rule you had to learn or calibrate to `MAPPING.md`.
- per-screen.06 Re-run once from a fresh capture of both apps before calling it done.
- per-screen.07 Port to idiomatic Compose (state hoisting, `NavHost`, immutable models). Host a platform view (`SwitchCompat` in `snippets/RNSwitch.kt`) only where Material 3 draws a different control than RN, and note each use in `MAPPING.md` (template: `mappings/mapping-file-template.md`).
