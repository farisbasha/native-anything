---
when: phase=port|fix, mode=web
level: should
check: review
evidence: https://vite.dev/guide/features
---
# Per unit

- per-unit.01 Read the original unit and everything it calls.
- per-unit.02 Keep the application code as it is: a build migration changes configuration, entry points and the places that read build-time values, not components.
- per-unit.03 Run the check for this unit and fix one cause per iteration.
- per-unit.04 Note every rule you used in `MAPPING.md`.
- per-unit.05 For each value that comes from the build (an API address, a public URL, a mode check), script a flow state that shows it: a request that only works with the right address, a page that only renders in the right mode.
