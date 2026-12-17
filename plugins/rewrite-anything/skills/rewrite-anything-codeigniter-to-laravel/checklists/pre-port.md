---
when: phase=plan|scaffold, mode=api
level: should
check: review
evidence: proof/PREREG.md
---
# Before the port

- pre-port.01 The original builds and runs on this machine.
- pre-port.02 Tests of the original pass, or the failing ones are listed.
- pre-port.03 The same seed data is available to both sides.
- pre-port.04 Freeze both clocks: PHP (libfaketime) and the database (`init_connect` sets the session timestamp), since the dashboard
  and the overdue list are computed with `NOW()` in SQL.
- pre-port.05 Seed through the original's own pages, then set the random values they draw (guest link keys, the cron key, password
  hashes) to fixed ones, so two builds of the pin give the same dump.
- pre-port.06 Replace branded artwork the licence restricts by same-size placeholders on both sides, pinned by hash, before any capture.
