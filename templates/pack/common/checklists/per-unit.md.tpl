---
when: phase=port|fix, mode={{mode}}
level: should
check: review
evidence: TODO(pack) a repository path or URL: your proof run or the sample the checks come from
---
# Per unit

- per-unit.01 Read the original unit and everything it calls.
- per-unit.02 Port the logic (formatters, derived values), not only the look.
- per-unit.03 Run the check for this unit and fix one cause per iteration.
- per-unit.04 Note every rule you used in `MAPPING.md`.
- TODO(pack): add the steps that are specific to this pair, each line starting with the next id (`per-unit.05`).
