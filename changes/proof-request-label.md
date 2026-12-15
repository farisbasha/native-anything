---
type: feature
---
Outside contributors can get a hosted API proof: a maintainer adds the label `run-proof` to the pull request and the new "Proof request" workflow runs the hosted proof for every `examples/api-*/` folder it touches (the port from the pull request, the config and rig from the base commit when the folder already exists), then comments the result. It never writes the proof ledger.
