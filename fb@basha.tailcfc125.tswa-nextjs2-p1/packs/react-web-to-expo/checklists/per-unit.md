---
when: phase=port|fix, mode=app
level: should
check: review
evidence: packs/react-web-to-expo/proof/README.md
---
# Per-state checklist

- per-unit.01 Read the web page and every component it renders; list its texts and controls.
- per-unit.02 Port with `mappings/layout-and-text.md`; give every control the web's accessible name (`mappings/accessibility.md`).
- per-unit.03 Capture the port with the same flow and run `rwa web compare`; fix what each finding names.
- per-unit.04 Add every rule you had to learn to `MAPPING.md`, with the compare run that showed it.
- per-unit.05 Rerun from a fresh capture of both sides before calling the state done.
