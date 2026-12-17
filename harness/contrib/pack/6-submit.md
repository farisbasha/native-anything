# Card: pack, step 6: submit what a maintainer can prove

The pull request is ready when `rwa pack done <id>` is green and `rwa pr ready` has no TODO line.

## contrib.pack.25 Meet the definition of done
- when: type=pack, step=submit
- level: must
- check: rwa pr ready

Run `rwa pack done <id>`. It checks: no status claimed, every mapping with evidence, no `TODO(pack)`, PREREG.md filled and committed before the port, PORT-LOG.md with entries and rule ids, a valid local proof report, DEFECTS.md decided, a "Not covered" list in `proof/README.md`.
Do:    fix each line in the card it names.
Don't: fill a section with filler to turn a line green.
Why:   until the pack has a proof on `main`, `rwa pr ready` blocks on the same lines.

## contrib.pack.26 Say what is not covered
- when: type=pack, step=submit
- level: must
- check: rwa pack done <id>

Under "## Not covered" in `proof/README.md` list what the proof did not look at: states, endpoints, devices, dark mode, behaviour, versions.
Do:    copy "Not compared" from PREREG.md and add what you learned.
Don't: write "fully covered".
Why:   readers trust a result whose limits are written next to it.

## contrib.pack.27 Ask for the hosted run; only main counts
- when: type=pack, step=submit
- level: must
- check: review

Write "please run the hosted proof" in the pull request. A maintainer reads your rig and port, then adds the `run-proof` label; that run only comments. After the merge a maintainer runs the proof from `main`, and only that entry in the ledger can make the pack verified.
Do:    paste your local numbers and say they are local.
Don't: start workflows yourself or edit the ledger.
Why:   the judge must come from `main`, never from the branch it judges.

## contrib.pack.28 A second application comes later
- when: type=pack, step=submit
- level: should
- check: review

One application per pull request. A second application of the same pair is its own pull request with its own PREREG.md and an `app` slug, after the first is merged.
Do:    note good second candidates in the README.
Don't: add two applications at once.
Why:   the ledger counts each application on its own; a pack must pass on all of them.
