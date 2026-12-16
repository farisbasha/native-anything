---
type: fix
---
After `rwa judge lock`, a changed plan no longer dead-ends: `rwa next` says `rwa judge relock --reason "..."`, which proves the rig again for the new plan and renews the lock; `rwa judge lock` answers `plan-changed-after-lock`.
