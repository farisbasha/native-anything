---
type: fix
---
`rwa new proof <id> --from <proof>` renames every container, network and host port of the copied proof (its database port
too) to the new proof's own, and no longer copies the source's planted defects (`planted/`, `planted-bugs.api.json`), so
the two proofs can run on one host.
