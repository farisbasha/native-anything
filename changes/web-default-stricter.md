---
type: change
---
`rwa web compare` is stricter by default for a web pair captured by one browser. The structural check drops the native platform floor (1 px, 2 %, dE 3) and also compares the visible text and text colour of controls, and, from the new capture driver, declared state (checked, selected, aria-current, expanded, pressed, disabled), borders, underline and opacity. The pixel check with the default thresholds also holds each region of differing pixels to the 98.5 % ink match locally, so a changed word or a lost underline is no longer averaged away over the page. Native comparisons are unchanged. A pair that passed the strict budget still passes. Seeded-defect results before and after: docs/trust/web-default-defects.md.
