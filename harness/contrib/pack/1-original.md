# Card: pack, step 1: choose the original application

The original is the application you port and prove against. Choose it before you write anything else; every later
step depends on it.

## contrib.pack.06 Take a pair from the wanted list, and say so
- when: type=pack, step=choose
- level: should
- check: review

Pick a pair from the wanted catalogue: `rwa wanted` lists the open ones (`packs/wanted.yaml`), `rwa new pack <from>-to-<to>` with its id fills in what the entry knows. Check `packs/` and the open pull requests: nobody may have it.
Do:    claim it on its `pack-wanted` issue first.
Don't: start a pair someone else is building.
Why:   two half packs help nobody.

## contrib.pack.07 Only a permissive licence you can point to
- when: type=pack, step=choose
- level: must
- check: rwa pack done <id>

The original must be MIT, Apache-2.0, BSD, ISC or another permissive licence, in a LICENSE file at the commit you pin. No licence file, a licence named only in `package.json`, a copyleft licence or "all rights reserved": choose another application.
Do:    write the SPDX id and where you read it in PREREG.md.
Don't: assume a licence from a README badge or a fork.
Why:   the proof clones and runs the original; the project may only ship permissive samples.

## contrib.pack.08 Pin the full commit
- when: type=pack, step=choose
- level: must
- check: rwa pack done <id>

Write the full 40-character commit in PREREG.md and in the proof's build or `pins.env`. Never a branch or a tag.
Do:    `git rev-parse HEAD` in your clone of the original.
Don't: pin `main` or a short hash.
Why:   a hosted run rebuilds the original from that commit; a moving branch changes the reference under you.

## contrib.pack.09 A real application with enough to compare
- when: type=pack, step=choose
- level: should
- check: review

Prefer an application people use (stars, forks, a public deployment) over a demo, with at least about ten endpoints (api) or five screens with states (web, app). It must run offline in Docker or a browser with no paid service or key.
Do:    list the candidates you looked at and why you dropped each.
Don't: write a toy original to match your port.
Why:   a pack is only as good as the variety its proof saw.
