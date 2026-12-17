---
type: feature
---
`android-proof.yml` takes `defects`: after the proof it builds the port once per planted defect (`RWA_DEFECT=<id>`, listed in `defects.json` next to the config), proves only the screen it touches and prints a caught/missed table (`scripts/android-defects.mjs`). Defect runs are never recorded in the ledger.
