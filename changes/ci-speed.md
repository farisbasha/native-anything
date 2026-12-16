---
type: internal
---
CI is faster: the readiness audit reuses the self-test result instead of running it again, the slow checks run side by side, short jobs are steps of one job, a new push cancels the older work of the same pull request, and merges close together test only the newest commit. `ci-ok` now also fails on a skipped job and covers the Next.js backend ports.
