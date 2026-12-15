---
type: internal
---
Reusable `web-proof.yml` workflow (dispatch and `workflow_call`): builds both apps of a web pair with a pair's `gate.sh` on a hosted Ubuntu runner with the Chrome on the image, runs the structural and the pixel compare, writes a summary table (`scripts/web-proof-summary.mjs`) and uploads the captures as an artifact.
