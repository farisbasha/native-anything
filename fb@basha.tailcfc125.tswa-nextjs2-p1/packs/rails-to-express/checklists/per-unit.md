---
when: phase=port|fix, mode=api
level: should
check: review
evidence: examples/api-rails-to-express/port/MAPPING.md
---
# Per controller

- per-unit.01 Read the route, the controller (filters and `rescue_from` included), the model with its callbacks and concerns, and the view.
- per-unit.02 Port the order of the filters: authenticate, find, then the action body.
- per-unit.03 Port message wording, status codes and key order before improving them.
- per-unit.04 Check which definition of a method wins when a module and the class both define it.
- per-unit.05 Write the callbacks of this model as SQL in the same transaction, in the order Rails runs them.
- per-unit.06 Port the serializer key by key, including keys that are left out and values that are cached.
- per-unit.07 Run `rwa prove api` and fix one cause per iteration. Fix the port, never the original.
- per-unit.08 Record every decision in `MAPPING.md` with a number next to the files it touches.
