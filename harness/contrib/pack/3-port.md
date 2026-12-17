# Card: pack, step 3: port with a log, turn the log into rules

The port is the sample; the rules are the pack. `proof/PORT-LOG.md` is how one becomes the other.

## contrib.pack.14 Log as you go
- when: type=pack, step=implement
- level: must
- check: rwa pack done <id>

Each time the original surprises you, the pack is silent or wrong, or a run finds a difference, add one line under "## Log": what happened, the evidence (file, finding id, run), what you did. List what you read under "## What I read".
Do:    write the entry the moment it happens.
Don't: tidy the log into a success story afterwards.
Why:   the log is the evidence for every rule.

## contrib.pack.15 Port behaviour, not your taste
- when: type=pack, step=implement
- level: must
- check: review

Copy what the original does, odd parts included: status codes, error texts, key order, rounding, empty states. Keep the layers the pair is not about.
Do:    match a strange 500 or a trailing slash exactly.
Don't: fix a bug of the original in the port.
Why:   the proof compares behaviour; an improvement is a difference.

## contrib.pack.16 Turn repeatable entries into rules
- when: type=pack, step=implement
- level: must
- check: rwa pack done <id>

An entry that would happen again in another application of this pair becomes a rule in `mappings/` or `checklists/`: id, source, target, why, evidence link. Name its id under "## Turned into rules". One-off quirks go under "## Not turned into rules".
Do:    `routing.03: from entry 2`.
Don't: write a rule no entry or upstream page backs.
Why:   `rwa pack done <id>` checks that each named id exists.

## contrib.pack.17 Write rules in the pack voice
- when: type=pack, step=implement
- level: should
- check: rwa pack check packs/<id> --strict

Imperative, one behaviour per row, a concrete name or number, the pitfall in "why". A rule file holds at most 60 lines: split by area early, ids stay. Read `docs/packs/STYLE.md`.
Do:    "Return 422 with `{errors: {field: [msg]}}` for a failed validation."
Don't: "Handle errors appropriately."
Why:   agents follow concrete rules and skim vague ones.
