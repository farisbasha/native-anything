---
when: phase=port|fix, mode=api
level: should
check: review
evidence: examples/symfony-demo/PREREG.md
---
# Per route

- per-unit.01 The route answers with the original's status code and `Location`.
- per-unit.02 The HTML is the original's after normalising, whitespace included.
- per-unit.03 The rows it writes are the original's in the logical tables.
- per-unit.04 It sets the cookies the original sets, and no others.
- per-unit.05 Every deviation found is in the port log with its evidence.
