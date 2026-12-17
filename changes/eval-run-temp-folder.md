---
type: fix
---
`rwa eval run`: each run of the `harness-long` suite gets its own temp folder, and scratch files an agent wrote to the shared `/tmp` during a run are removed afterwards and listed in the row, so one run's notes never reach the next.
