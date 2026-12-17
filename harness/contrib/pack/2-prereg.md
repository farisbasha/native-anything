# Card: pack, step 2: pre-register before you port

Write `proof/PREREG.md` (the scaffold made it) and commit it alone, before any port file. It fixes what you will
compare and what counts as a pass while you cannot yet know the result.

## contrib.pack.10 Commit the pre-registration first
- when: type=pack, step=scaffold
- level: must
- check: rwa pack done <id>

Fill PREREG.md, then commit it on its own. Port files come in later commits. It may be its own pull request: `rwa pr ready` then asks only for the pre-registration.
Do:    `git add packs/<id>/proof/PREREG.md` and commit it before the port.
Don't: write it at the end to match what passed.
Why:   criteria chosen after the result can be bent to fit it; `rwa pack done <id>` checks the order in git.

## contrib.pack.11 List states and requests before porting
- when: type=pack, step=scaffold
- level: must
- check: rwa pack done <id>

In "What will be compared", one row per request group (api) or per state (web, app): at least three, how each is reached and why it matters. Include errors, empty lists, signed-out and invalid input.
Do:    open the original and list what a user can reach.
Don't: list only the happy path.
Why:   the proof compares only what you list; a missing state is an untested state.

## contrib.pack.12 Fix the criteria at the defaults
- when: type=pack, step=scaffold
- level: must
- check: review

Write the pass criteria with the project's default thresholds, no waivers, the noise floor and the planted defects. Write what will not be compared under "Not compared".
Do:    "every state passes at the default thresholds, no waiver".
Don't: write a tolerance you picked for this port.
Why:   a reviewer compares the result with these lines.

## contrib.pack.13 Amend in the open, never in place
- when: type=pack, step=implement
- level: must
- check: rwa pack done <id>

When the plan must change after the port began, add an entry under "## Amendments": date, what changed, why. Leave the sections above as they were.
Do:    "18 Dec: dropped state `export`, the original needs a paid key."
Don't: edit a criterion after a failing run.
Why:   `rwa pack done <id>` fails when anything above "## Amendments" changed after the port began.
