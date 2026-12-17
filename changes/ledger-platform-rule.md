---
type: breaking
---
`verified` now needs the newest proof of every platform a pack claims. Ledger entries of app packs record `platform` (`ios`, `android` or `web`), set by `rwa ledger add` from the workflow that was recorded and never from the uploaded file; older entries read as the platform their workflow implies. `pack.yaml` can list `platforms:` (default: the target's natural ones, checked by `rwa pack check`). A missing platform keeps a pack experimental with the reason "no android proof yet"; the catalog, the README table and the docs site show it as "iOS ✓, Android ✗ (4/5)".
