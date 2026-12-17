---
type: fix
---
Proof ledger: one run can prove several applications of the same pack. A new entry of a named application is written to `<date>-<run-id>-<app>` (the first application keeps `<date>-<run-id>`, and old folders read as before), so the web proof of react-vite-to-nextjs with Conduit and tennis-shop no longer fails to publish with "entry already exists". The web-proof plan now refuses, with a clear message, a run in which two proofs of one pack would record the same application.
