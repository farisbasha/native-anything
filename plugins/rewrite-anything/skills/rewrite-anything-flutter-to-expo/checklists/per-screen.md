# Per-screen checklist

- [ ] Read the widget and everything it builds; list the labelled elements (`Semantics`, texts).
- [ ] Port with `../mappings/layout-rules.md` and `../mappings/widgets.md`; set `accessibilityLabel` where the Dart code has a `Semantics` label.
- [ ] `rwa parity <screen>`; fix what the output names (cluster offsets, missing labels); repeat.
- [ ] If the screen has `CustomPaint`, charts or a platform view: say so in `MAPPING.md` and compare by pixels only.
- [ ] Add every rule you had to learn or calibrate to `MAPPING.md`.
- [ ] Re-run once from a fresh capture of both apps before calling it done.
