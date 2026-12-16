---
type: docs
---
The README, the docs site, docs/agents.md and llms.txt now describe rewrite-anything as a migration harness for coding agents (`rwa start`, `rwa next`, `rwa prove`, `rwa signoff`), from one source (docs/how-it-works.md, copied by `rwa agents sync`). The README's verified-pack table is generated from the proof ledger (`node scripts/readme-facts.mjs --packs --write`), and CI fails if it lists a pack the ledger does not back. The threat model names the three tiers (instructed, tamper-evident, attested).
