# Card: detector

Add or fix a stack detector. Paths and checks: type `detector` in `harness/contrib/types.yaml`. Then read
`harness/contrib/pull-request.md`.

## contrib.detector.01 Read the registry and the nearest detector
- when: type=detector, step=understand
- level: must
- check: review

Read `docs/detect.md`, `src/core/detect/registry.ts` and the detector of the closest framework in `src/core/detect/detectors/`.
Do:    copy how a sibling reads manifests and records evidence.
Don't: add a new way of reading files.
Why:   detectors only read files through the shared view; that keeps detection read-only and safe.

## contrib.detector.02 Create the files with the scaffold
- when: type=detector, step=scaffold
- level: must
- check: rwa pr ready

Run `rwa new detector <id> --builtin`. It writes the detector, a test and a fixture, and prints the registry line to add.
Do:    add the printed line to `src/core/detect/registry.ts`.
Don't: write the detector file from scratch.
Why:   the scaffold has the interface and test shape CI expects.

## contrib.detector.03 Prove every guess with a file
- when: type=detector, step=implement
- level: must
- check: npm test

Every field the detector fills carries the file that proves it and a confidence. Guesses stay guesses.
Do:    a fixture under `test/fixtures/detect/<id>/` with the smallest real manifest.
Don't: a confidence of 1 for a run command read from a README.
Why:   users and agents check guesses by their evidence.

## contrib.detector.04 Regenerate the docs table
- when: type=detector, step=implement
- level: must
- check: UPDATE_DETECT_DOC=1 npm test -- detect

Run `UPDATE_DETECT_DOC=1 npm test -- detect` and commit the changed `docs/detect.md`.
Do:    commit the regenerated table with the detector.
Don't: edit the table in `docs/detect.md` by hand.
Why:   the test fails when the table and the registry differ.

## contrib.detector.05 Run the checks
- when: type=detector, step=submit
- level: must
- check: rwa pr ready

Run `npm run lint`, `npm run typecheck` and `npm test`, or `rwa pr ready` for all of them.
Do:    fix the first failure, then run again.
Don't: skip the full suite because the detector test passed.
Why:   the registry tests cover every detector at once.
