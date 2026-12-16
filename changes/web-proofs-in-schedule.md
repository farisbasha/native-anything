---
type: feature
---
Web proofs join the proof schedule: the weekly repro and monthly fresh runs now re-prove `vue-to-react` like the API packs (one automatic retry before a demotion, one issue per pack, fresh runs ignore the port's lockfile and record the installed stack versions). `web-proof.json` takes an optional `stack`; `build-port.sh` must honour `RWA_FRESH=1`. A manual schedule run routes an id to the workflow that has it.
