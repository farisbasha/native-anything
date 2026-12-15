---
type: feature
---
`rwa web compare --pixel` checks a web pair in replica mode: both sides were captured by the same browser, so each state's screenshot is compared pixel by pixel with the same verdict rule as the native replica mode (ink match, largest diff cluster, flat-surface colour), with diff images (`--diff-dir`) and a `rwa.web-pixel-report.v0` file (`--out`). New device profile `desktop-1280` for `rwa web capture`, a per-state `start` path in flow files, and hash-only `goto` (`/#/login` after `/#/`) no longer waits for a load event that never comes.
