---
when: phase=port|fix, mode=app
level: must
check: rwa prove
evidence: examples/minimal-todo-compose/PORT-LOG.md
---
# Per screen

- per-unit.01 Read the layout XML, its styles and themes, the Activity or Fragment, and every library view it inflates (with the library's resources for this device's qualifiers).
- per-unit.02 Port the logic that decides what shows (formatters, visibility, data cleaned on load), not only the look.
- per-unit.03 Lay weighted LinearLayouts out as arithmetic on the window height, and check the screen in each keyboard state it appears in.
- per-unit.04 Draw TextView text with `ViewText`, the original's drawables with their own resources; keep input, focus and semantics real.
- per-unit.05 After `rwa prove`, measure offsets with `snippets/align.mjs` and fix one cause per iteration; move drawings with padding, frames with offsets.
- per-unit.06 Log every place the pack was wrong or silent in the port log, with the run that showed it.
