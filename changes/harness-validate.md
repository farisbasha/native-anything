---
type: feature
---
`rwa validate <file>`: checks the migration files an agent writes (plan.json, mapping.json, journal.jsonl, state, next
step, hand-over) by their `schema` field. Every issue has a code, a JSON pointer and a fix line; the plan is checked
for coverage against discovery.json, mapping rows for real files, units and rule ids. New schemas: plan, mapping,
state, journal, next and handover (all @0). Guide: docs/validate.md.
