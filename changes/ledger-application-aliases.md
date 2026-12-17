---
type: feature
---
Proof ledger: entries record the original they ran against (repository and pinned commit), and `pack.yaml` can declare `applicationAliases` for entries recorded under a wrong application name. An alias counts only when both entries have the same original (recorded, or read with git at the judge commit of an older entry); otherwise `rwa pack check` reports an error. `nextjs-to-laravel` declares the first alias and reads `verified`.
