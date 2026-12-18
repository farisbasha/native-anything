---
when: phase=port|fix, mode=web
level: should
check: review
evidence: packs/backbone-to-react/proof/PREREG.md
---
# Per unit

- per-unit.01 Read the view, its template and every view it triggers or listens to.
- per-unit.02 Write down which DOM changes the view makes by hand (`show`, `hide`, `addClass`, `after`, `remove`) and give each one a piece of state.
- per-unit.03 Port the logic (trim, sort, filter match, which pane an action shows), not only the look.
- per-unit.04 Run the check for this unit and fix one cause per iteration.
- per-unit.05 Note every rule you used in `MAPPING.md`.
