---
when: phase=port|fix, mode=web
level: should
check: review
evidence: packs/angularjs-to-angular/examples/conduit/port/src/app
---
# Per unit

- per-unit.01 Read the state, its controller, its template and every component, directive and filter the template uses.
- per-unit.02 Copy the template file first and change only the directive syntax; keep its whitespace, element by element (check.01).
- per-unit.03 Port the services the unit calls first, with the error shape (`err.error.errors`) and the query order (http.04).
- per-unit.04 For each `=` binding, find every reader of the object before choosing who owns the state (components.04).
- per-unit.05 Make every field the template reads a signal, or say why it is set only before the first render (state.01).
- per-unit.06 Note every rule you used in `MAPPING.md`.
