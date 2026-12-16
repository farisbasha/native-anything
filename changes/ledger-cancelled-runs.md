---
type: change
---
Proof ledger: a proof run that a maintainer cancelled before it finished is recorded as `cancelled`. It is shown, but the proof before it still decides the status. A run that had already failed counts as `fail`, a run that timed out stays an error, and two cancelled runs in a row take `verified` away.
