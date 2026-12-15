---
type: feature
---
`rwa pack ready <pack>` lists everything a pack pull request still needs (checker, stale generated files, the proof folder contract, report, changelog fragment) with the command that fixes each item, and `rwa pack check` now says when `rwa agents sync` is due. `rwa new proof <pack-id>` copies the gold API proof folder to `examples/api-<id>/` and rewrites container prefix, network, image, config name and picks two free host ports. The API pack scaffold now says "an Express", lists the `parity api` command, has no marker in a comment and a `status` in `poster.json`. The Express proof rigs no longer need bash 4.
