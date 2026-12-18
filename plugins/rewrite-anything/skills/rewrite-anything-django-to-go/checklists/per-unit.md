---
when: phase=port|fix, mode=api
level: should
check: review
evidence: packs/django-to-go/proof/PREREG.md
---
# Per unit

- per-unit.01 Read the original unit and everything it calls.
- per-unit.02 Port the logic (validators, model methods, derived values), not only the response shape.
- per-unit.03 Run the check for this unit and fix one cause per iteration.
- per-unit.04 Note every rule you used in `MAPPING.md`.
