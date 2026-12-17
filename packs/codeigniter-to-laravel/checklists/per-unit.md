---
when: phase=port|fix, mode=api
level: should
check: review
evidence: proof/PREREG.md
---
# Per unit

- per-unit.01 Read the original unit and everything it calls.
- per-unit.02 Port the logic (formatters, derived values), not only the look.
- per-unit.03 Run the check for this unit and fix one cause per iteration.
- per-unit.04 Note every rule you used in `MAPPING.md`.
- per-unit.05 Replay the unit's requests with the CSRF cookie set (signed-out pages too), or every form carries a new random token.
