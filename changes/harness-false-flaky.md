---
type: fix
---
A unit that failed because of a bug in another unit is no longer called `flaky` after the fix; before, it stayed flaky for good and blocked `rwa signoff`.
