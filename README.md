# Proof ledger

This branch holds the results of proof runs for rewrite-anything packs. It is written only by the
`Proof ledger (publish)` workflow on `main`. Do not edit it by hand and do not open pull requests against it.

Layout: `<pack-id>/<date>-<run-id>/meta.json` and `report.json`. Read it with `rwa ledger pull`,
`rwa ledger list`, `rwa ledger verify --attest`. See docs/proof-ledger.md on `main`.

Entries with provenance `migrated` were seeded from the status fields packs used to carry; the next
maintainer-dispatched proof adds an attested entry on top of them.
