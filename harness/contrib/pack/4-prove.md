# Card: pack, step 4: prove it locally, then make it fail on purpose

Pick the proof kind from what the original is, then read its card: `pack-api.md` (endpoints), `pack-web.md` (pages in
a browser), `pack-app.md` (native screens).

## contrib.pack.18 Run the proof of your kind to its end
- when: type=pack, step=prove
- level: must
- check: rwa pack done <id>

Run the full proof locally, with probes and the noise floor, and link the report in `pack.yaml` (`proof.report`). A red run is a result too.
Do:    `rwa report validate <file>` on the report you commit.
Don't: commit a fast-loop run without the noise floor as the result.
Why:   a maintainer reruns exactly this; the numbers in your README come only from it.

## contrib.pack.19 Plant defects and keep the table
- when: type=pack, step=prove
- level: must
- check: rwa pack done <id>

Plant at least three small, realistic bugs, one at a time: a missing owner check, a wrong status, a dropped field, a hard delete. Run the proof on each. Fill `proof/DEFECTS.md`: result `caught` or `missed`, and why for each miss. Name the hosted run each table was scored from (its run id, in the table's section): the definition-of-done check and the proof check fail a scored table that cites no run.
Do:    keep the missed rows and say what masked them.
Don't: plant only defects you know it catches.
Why:   a proof that cannot fail proves nothing.

## contrib.pack.20 Measure the noise floor
- when: type=pack, step=prove
- level: must
- check: rwa pack done <id>

Compare the original with itself (the proof does it with noise runs). Anything that differs there, such as clocks, ids or random order, is fixed in the setup: seed, clock, sort.
Do:    freeze the clock and seed random values on both sides.
Don't: count a difference the original has with itself as a port bug.
Why:   noise hides real findings and invites waivers.
