---
type: change
---
`nativeany` command deprecation, step 1 (docs/policies/versioning.md): the command now prints a one-line hint on stderr (silence with `REWRITE_ANYTHING_QUIET_DEPRECATION=1`) and still runs the same CLI. The `native-anything` pointer package has its source in `packages/native-anything` (0.2.0, to be published by the maintainer): it forwards to the `rwa` entry of the installed rewrite-anything, so it keeps working when this package drops its own `nativeany` bin. Removal is scheduled in the policy: not before `0.4.0-alpha.1` and 30 days after the pointer release; it will be listed under *breaking*.
