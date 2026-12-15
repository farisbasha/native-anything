---
type: breaking
---
A pack's status is computed from a proof ledger (the `proofs` branch, written only by the `Proof ledger (publish)` workflow, every report attested with GitHub artifact attestations), never from `status`, `proof.reproduced_in_ci` or `proof.ci_run` in `pack.yaml` (now ignored with a warning; the three verified API packs are migrated). New `rwa ledger pull|list|show|verify`, `rwa pack check|catalog --ledger <dir>`; without a ledger every pack counts as experimental. See docs/proof-ledger.md.
