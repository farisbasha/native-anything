---
type: change
---
The per-pack `AGENTS.md` paste-in snippet is deprecated: `rwa new pack` no longer writes it and `rwa pack check` no longer requires it (a pack that has one, or declares `entry.agents_snippet`, is still checked). The kernel that `rwa init` writes, plus the pack rules `rwa next` prints for each step, replace it. The files and the manifest key are removed in the release after the next one.
