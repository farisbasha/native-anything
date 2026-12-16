# Per unit (route or component)

- Every route in the Vue router has a route in the React router, with the same path
- Each `<script setup>` composable has a hook with the same name and the same inputs
- Each `v-if` and `v-for` branch has its JSX branch; keys are the original keys
- Each emitted event is a callback prop; each slot is `children` or a render prop
- Each `watch` is either a derived value or an effect with a dependency list that passes the hooks lint rule
- `<style scoped>` rules live in a CSS module and are applied to the same elements
- Every control has the accessible name it has in the original, including names the original gets by accident
- The flow state for this unit captured on both sides and `rwa web compare` printed PASS (structural), then `--pixel` was tried
- Findings you could not fix are written next to the state in the port's `MAPPING.md`
