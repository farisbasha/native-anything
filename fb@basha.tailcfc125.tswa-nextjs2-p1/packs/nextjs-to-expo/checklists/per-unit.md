---
when: phase=port|fix, mode=app
level: should
check: review
evidence: packs/nextjs-to-expo/proof/README.md
---
# Per-state checklist

- per-unit.01 Read the page, its layouts, and every component and data function it uses; list the texts and controls.
- per-unit.02 Port it as an Expo Router file; replace each server-side read with a client fetch (`mappings/data-and-rendering.md`).
- per-unit.03 Give every control the accessible name the web page has (`mappings/forms-and-auth.md`).
- per-unit.04 Capture the port with the same flow and run `rwa web compare`; fix what each finding names.
- per-unit.05 Add every rule you had to learn to `MAPPING.md`, with the compare run that showed it.
- per-unit.06 Rerun from a fresh capture of both sides (reset and seed both databases) before calling the state done.
