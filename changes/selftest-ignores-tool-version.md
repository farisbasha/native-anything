---
type: fix
---
`rwa selftest --compare` ignores the `toolVersion` field, so a release version bump alone no longer marks the committed self-test result stale.
