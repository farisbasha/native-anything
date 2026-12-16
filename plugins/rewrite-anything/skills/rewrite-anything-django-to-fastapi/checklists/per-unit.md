---
when: phase=port|fix, mode=api
level: should
check: review
evidence: examples/api-django-to-fastapi/MAPPING.md
---
# Per unit

- per-unit.01 Read the original unit and everything it calls: the Ninja operation, its schemas, the model methods.
- per-unit.02 Port the logic (formatters, derived values), not only the shape: `bio or None`, the slug, the dates.
- per-unit.03 Run the check for this unit and fix one cause per iteration.
- per-unit.04 Note every rule you used in `MAPPING.md`.
- per-unit.05 Check the order: auth, validation, lookup, permission, write, side effect.
- per-unit.06 Declare handlers with `def`, not `async def`, when they hash or query synchronously.
- per-unit.07 A unit test covers each rule that needs a value made by Django (hash, token, slug).
