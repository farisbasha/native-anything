---
type: fix
---
API seeded defects: a table can name its port folder (`root`, default `src`; `.` for a port without src/), and the hosted workflow fails when the runner does (an all-errors run no longer ends green).
