---
when: phase=port|fix, mode=app
level: should
check: review
evidence: packs/ionic-to-expo/proof/PORT-LOG.md (entries are added as the ionic-conference-app port is written)
---
# Per unit

- per-unit.01 Read the original unit and everything it calls.
- per-unit.02 Port the logic (formatters, derived values), not only the look.
- per-unit.03 Run the check for this unit and fix one cause per iteration.
- per-unit.04 Note every rule you used in `MAPPING.md`.
