---
type: change
---
`npm test` ends with a `FAILED TESTS` list (test name, file and the first lines of its error) instead of only a count. `rwa validate` now records a validated plan when `--dir` is a symlink to the working folder (macOS temp folders), which fixed `rwa approve plan` saying `plan-not-validated`. CONTRIBUTING says a CI round takes about ten minutes.
