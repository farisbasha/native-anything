---
when: phase=port|fix, mode=app
level: should
check: review
evidence: packs/gatsby-to-nextjs/proof/PREREG.md
---
# Per unit

- per-unit.01 Read the original unit and everything it calls.
- per-unit.02 Port the logic (formatters, derived values), not only the look.
- per-unit.03 Run the check for this unit and fix one cause per iteration.
- per-unit.04 Note every rule you used in `MAPPING.md`.
- per-unit.05 For a template, port its GraphQL query as reads of the same content files with the same filter, sort and limit, and check the order of equal dates against the original's pages.
