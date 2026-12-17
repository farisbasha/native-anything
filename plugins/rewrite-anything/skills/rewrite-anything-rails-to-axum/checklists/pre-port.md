---
when: phase=plan|scaffold, mode=api
level: should
check: review
evidence: packs/rails-to-axum/proof/PORT-LOG.md
---
# Before the port

- pre-port.01 Read `packs/rails-to-express` first: its rules are the Rails side of this pair; this pack adds the Rust side.
- pre-port.02 The original builds from a pinned commit with its fixture patches (inline jobs, a stable order) and the same `seed.sql` on both sides.
- pre-port.03 You have the original's recorded answers for the whole corpus, and `rails routes` for the API namespace (`routing.01`).
- pre-port.04 When the original cannot run on your machine, a proven port of it may stand in for the local loop; say so on every local number and let the hosted run decide.
- pre-port.05 `proof/PREREG.md` is committed before any port file.
