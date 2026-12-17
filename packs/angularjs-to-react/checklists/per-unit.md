---
when: phase=port|fix, mode=web
level: should
check: review
evidence: packs/angularjs-to-react/examples/conduit/PREREG.md
---
# Per unit

- per-unit.01 Read the state, its template, its controller and every component and directive the template uses.
- per-unit.02 Read the DOM the original renders for the unit (host elements, comment and whitespace text nodes, `ng-hide` classes), not only the template.
- per-unit.03 Port the services the unit calls first, with the `$http` error shape (`err.data.errors`).
- per-unit.04 For each `=` binding, find every reader of the object before choosing who owns the state.
- per-unit.05 Capture the unit's states with the same flow and fix one cause per iteration.
- per-unit.06 Note every rule you used in `MAPPING.md`.
