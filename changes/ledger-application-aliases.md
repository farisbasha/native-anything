---
type: feature
---
Proof ledger: entries record the original they ran against (repository and pinned commit), and `pack.yaml` can declare `applicationAliases` for entries recorded under a wrong application name. An alias counts only when both entries record the same original and port tree; otherwise `rwa pack check` reports an error.
