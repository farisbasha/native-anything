# Card: pack-rule

Add or fix a rule or mapping in one pack. Paths and checks: type `pack-rule` in `harness/contrib/types.yaml`. Then read
`harness/contrib/pull-request.md`.

## contrib.pack-rule.01 Read the rule you change and its evidence
- when: type=pack-rule, step=understand
- level: must
- check: review

Open the mapping or checklist file and the evidence its `mappings/README.md` names. Read `docs/packs/STYLE.md`.
Do:    find the row by its first column and read the run it cites.
Don't: change a row you have not traced to its evidence.
Why:   rows encode measured behaviour; a guess undoes a measured fix.

## contrib.pack-rule.02 Change one pack only
- when: type=pack-rule, step=implement
- level: must
- check: rwa pr ready

Touch only `packs/<id>/mappings/`, `checklists/`, `snippets/` or `SKILL.md` of one pack.
Do:    open a second pull request for a second pack.
Don't: fix the same row in three packs at once.
Why:   each pack has its own maintainer and proof (kernel C8).

## contrib.pack-rule.03 Back a new must rule with a failing case
- when: type=pack-rule, step=implement
- level: must
- check: review

A new or stricter rule names the finding it prevents: a run with the mismatch and a run with the match, with numbers.
Do:    paste both numbers in the pull request.
Don't: add a rule because it sounds right.
Why:   a rule without a failing case is advice; mark it `should`.

## contrib.pack-rule.04 Keep the voice of the pack
- when: type=pack-rule, step=implement
- level: should
- check: review

Imperative, one behaviour per row, a concrete name or number, plain words, no em dashes, no emoji.
Do:    "Set `ignoreTrailingSlash: true` before porting any route."
Don't: "Adjust routing accordingly."
Why:   agents follow concrete rules and skim vague ones.

## contrib.pack-rule.05 Run the checks
- when: type=pack-rule, step=submit
- level: must
- check: rwa pr ready

Run `rwa pack check packs/<id> --strict`, `rwa agents sync --check` and `rwa docs check`, or `rwa pr ready` for all three.
Do:    run `rwa agents sync` when SKILL.md changed, and commit what it wrote.
Don't: edit the copy under `plugins/` instead of the pack.
Why:   the plugin copy is generated and CI compares it.
