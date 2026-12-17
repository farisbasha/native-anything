---
when: phase=port|fix, mode=web
level: should
check: review
evidence: https://v3-migration.vuejs.org/breaking-changes/
---
# Per unit

- per-unit.01 Read the original unit and everything it calls.
- per-unit.02 Port the logic (formatters, derived values), not only the look.
- per-unit.03 Run the check for this unit and fix one cause per iteration.
- per-unit.04 Note every rule you used in `MAPPING.md`.
- per-unit.05 Copy the component's template and its `<style>` block as they are; change only what a rule names. The DOM and the CSS are what the check compares.
- per-unit.06 For each component with `v-model` or `.sync`, script a flow step that changes the value: a plain page load cannot tell a working binding from a dead one.
