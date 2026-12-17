---
when: phase=port|fix, mode=app
level: must
check: rwa prove api
evidence: examples/theme-unit-test/PREREG.md
---
# Per template

- per-unit.01 Every address of the template in the list answers the original's status, `Location` and `Content-Type`.
- per-unit.02 The facts of each page match: title, canonical, feed links, text, links, images with alt text, forms, `<time>`.
- per-unit.03 The states of the template pass pixels and structure at both viewports.
- per-unit.04 Nothing was changed in the original, the flow, the address list or a tolerance to get a pass.
