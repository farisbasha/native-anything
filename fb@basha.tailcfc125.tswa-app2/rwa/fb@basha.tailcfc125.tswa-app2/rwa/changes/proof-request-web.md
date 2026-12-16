---
type: feature
---
The `run-proof` label also runs web proofs: for every `packs/*/examples/*/` folder with a `web-proof.json` that a pull request touches, `proof-request.yml` runs "Web proof (hosted)" as a preview with the same rules as the API proofs (the base supplies the flow, scripts and pins when the folder exists there; no port code runs in a job with a token; nothing writes the ledger; the label is removed afterwards).
