---
when: phase=port|fix, mode=app
level: should
check: review
evidence: ../proof/PREREG.md
---
# Per unit

- per-unit.01 Read the theme template and everything it calls.
- per-unit.02 Port the logic (dates, excerpts, menus, counters), not only the look.
- per-unit.03 Run the check for this unit and fix one cause per iteration.
- per-unit.04 Note every rule you used in `MAPPING.md`.
- per-unit.05 Check the unit's headers too: status, `Location`, `Cache-Control`, `Expires`, cookies.
