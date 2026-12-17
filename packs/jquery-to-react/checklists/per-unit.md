---
when: phase=port|fix, mode=web
level: should
check: review
evidence: packs/jquery-to-react/proof/PREREG.md
---
# Per unit

- per-unit.01 Read the handler, everything it changes in the DOM, and the DOM the built original shows after it ran.
- per-unit.02 For a plugin, apply `plugins.01` to `plugins.05` before writing its component.
- per-unit.03 Keep what the original does, odd parts included (a handler bound twice, an alert, a value rewritten while typing).
- per-unit.04 Note every rule you used in `MAPPING.md`.
