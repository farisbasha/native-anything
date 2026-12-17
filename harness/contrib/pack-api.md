# Card: pack, proof kind api (endpoints)

For an original that answers HTTP requests. Guide: `docs/api-proofs.md`, "Add another pair". Gold proof:
`examples/api-express-to-fastify/`.

## contrib.pack-api.01 Scaffold the proof folder, then pin the original
- when: type=pack, step=scaffold
- level: must
- check: node scripts/api-proof/check.mjs examples/api-<from>-to-<to>

Run `rwa new proof <from>-to-<to>` (`--lang ts` for a compiled target). Edit `pins.env` (repository and full commit) and `rig/Dockerfile.old`. A build step belongs in `rig/Dockerfile.new`; `port/` holds source only.
Do:    keep the contract commands of `rig.sh`.
Don't: change the container names and ports the scaffold chose.
Why:   two proofs on one machine must not collide.

## contrib.pack-api.02 Write requests for what users do
- when: type=pack, step=implement
- level: must
- check: review

The corpus follows PREREG.md: every request group, with a second user, anonymous access, bad input and missing records. The generated probes add the rest.
Do:    sign in as two users and try each other's records.
Don't: rely on the probes alone.
Why:   access and error paths are where ports differ most.

## contrib.pack-api.03 Run, then plant defects with the runner
- when: type=pack, step=prove
- level: must
- check: rwa pack done <id>

Rebase on `main` first, then run `scripts/api-proof/run.sh examples/api-<from>-to-<to> out`; `--no-probes --noise-runs 0` only while fixing. Copy the report, board and findings to `results/`. Last, plant 5 to 8 defects in `rig/mutants.json` and run `node scripts/api-proof/mutants.mjs examples/api-<from>-to-<to>`: each defect is a rebuild plus a proof run.
Do:    build every patched port once before the defect run.
Don't: report a fast-loop run, or a run judged before your last rebase.
Why:   a judge change on `main` means a new run; a patch that does not build costs a whole rerun.

## contrib.pack-api.04 Known traps
- when: type=pack, step=prove
- level: should
- check: review

Timestamp normalisation can hide a dropped millisecond (a planted defect in the Rails pack was missed this way); keep a request that shows raw times. Unordered queries need a stable order in the original's setup. A RealWorld corpus waiver applies only to a RealWorld original: delete it otherwise.
Do:    write each masked defect as missed, with the reason.
Don't: keep a copied waiver you cannot explain.
Why:   these are the misses earlier backend packs found.
