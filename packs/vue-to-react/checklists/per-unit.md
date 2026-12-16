---
when: phase=port|fix, mode=web
level: should
check: review
evidence: packs/vue-to-react/proof/results/parity-report.v0.json
---
# Per unit (route or component)

- per-unit.01 Every route in the Vue router has a route in the React router, with the same path
- per-unit.02 Each `<script setup>` composable has a hook with the same name and the same inputs
- per-unit.03 Each `v-if` and `v-for` branch has its JSX branch; keys are the original keys
- per-unit.04 Each emitted event is a callback prop; each slot is `children` or a render prop
- per-unit.05 Each `watch` is either a derived value or an effect with a dependency list that passes the hooks lint rule
- per-unit.06 `<style scoped>` rules live in a CSS module and are applied to the same elements
- per-unit.07 Every control has the accessible name it has in the original, including names the original gets by accident
- per-unit.08 The flow state for this unit captured on both sides and `rwa web compare` printed PASS (structural), then `--pixel` was tried
- per-unit.09 Findings you could not fix are written next to the state in the port's `MAPPING.md`
