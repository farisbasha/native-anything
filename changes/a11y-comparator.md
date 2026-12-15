---
type: feature
---
`rwa a11y` compares the accessibility trees of original and port (labels, roles, hints, states, tree order, 44 pt / 48 dp hit targets, text contrast) and prints findings with fix hints; `rwa conformance` measures any comparator's catch and false-alarm rate on recorded inputs (committed in `docs/trust/`, re-checked by `rwa selftest`); `rwa new comparator <id>` scaffolds a new one; the parity report gets an optional `a11y` block.
