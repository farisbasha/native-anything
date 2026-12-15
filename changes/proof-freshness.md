---
type: feature
---
Scheduled proofs: a weekly `repro` re-proof (one automatic retry, then the pack is demoted and one issue mentions its maintainers) and a monthly `fresh` run on the newest versions (flags the pack `stale`); `unmaintained` after 60 quiet days, `archived` after 180. `rwa pack catalog` shows a version matrix with proof dates, waiver count and per-item pass rate. See docs/proof-freshness.md.
