# Per-screen checklist

- [ ] Read the RN screen and its shared components; list the labelled elements.
- [ ] Build it from `RNView`/`RNText` (same `gap`, `padding`, `margin`, `flex`, `alignItems` as the RN style); no density tricks, no per-screen nudges.
- [ ] Port with the rules in `../mappings/layout-rules.md`; give every element the same label (`contentDescription` or text).
- [ ] `rwa parity <screen>`; fix what the output names (cluster offsets, missing labels); repeat.
- [ ] Add every rule you had to learn or calibrate to `MAPPING.md`.
- [ ] Re-run once from a fresh capture of both apps before calling it done.
