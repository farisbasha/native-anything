# Card: docs

Fix or improve the docs. Paths and checks: type `docs` in `harness/contrib/types.yaml`. Then read
`harness/contrib/pull-request.md`.

## contrib.docs.01 Check the claim against the code or a report
- when: type=docs, step=understand
- level: must
- check: review

Every number or capability a page states links a committed report or a command a reader can run.
Do:    link the report next to the number.
Don't: write "coming soon" or a number you did not see.
Why:   docs that overclaim cost trust that proofs earned.

## contrib.docs.02 Change only the page you were asked to
- when: type=docs, step=implement
- level: must
- check: rwa pr ready

Touch the page and nothing else. Formatting changes elsewhere go in their own pull request.
Do:    a diff of a few lines.
Don't: reflow a whole file while fixing one link.
Why:   small diffs are reviewed fast (kernel C4).

## contrib.docs.03 Never edit a generated block
- when: type=docs, step=implement
- level: must
- check: rwa agents sync --check

AGENTS.md, CLAUDE.md and the blocks between `rwa:contrib` markers are generated from `harness/contrib/`.
Do:    edit the source and run `rwa agents sync`.
Don't: fix a typo inside a marked block by hand.
Why:   the next sync undoes it and CI fails until then.

## contrib.docs.04 Use plain words
- when: type=docs, step=implement
- level: should
- check: review

Short sentences, the exact command, no em dashes, no emoji, English as the source.
Do:    "Run `rwa docs check`."
Don't: "Simply leverage the docs tooling."
Why:   readers often read in a second language.

## contrib.docs.05 Run the checks
- when: type=docs, step=submit
- level: must
- check: rwa pr ready

Run `rwa docs check` and `rwa agents sync --check`, or `rwa pr ready`.
Do:    fix each broken link or path it lists.
Don't: remove a link to silence the check.
Why:   the check exists because links rot.
