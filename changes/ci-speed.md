---
type: internal
---
CI is faster: the readiness audit reuses the self-test result instead of running it again, the slow checks run side by side, short jobs are steps of one job, and a new push cancels the older run of the same pull request. `ci-ok` now also fails on a skipped job and covers the Next.js backend ports.
