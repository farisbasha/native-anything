---
when: phase=port|fix, mode=app
level: should
check: review
evidence: examples/streakly-swiftui/parity/parity-report.v0.json
---
# Per-screen checklist

- per-screen.01 Read the RN screen and its shared components; list the labelled elements.
- per-screen.02 Port with the rules in `../mappings/layout-rules.md`; give every element the same accessibility label.
- per-screen.03 `rwa parity <screen>`; fix what the output names (cluster offsets, missing labels); repeat.
- per-screen.04 Add every rule you had to learn or calibrate to `MAPPING.md`.
- per-screen.05 Re-run once from a fresh capture of both apps before calling it done.
- per-screen.06 Port to idiomatic SwiftUI (`@Observable` stores, `NavigationStack`, value types). Use the UIKit-backed helpers in `snippets/RNLayout.swift` only where RN's layout model differs (text wrapping, line height, text inputs, switches), and note each use in `MAPPING.md` (template: `mappings/mapping-file-template.md`).
