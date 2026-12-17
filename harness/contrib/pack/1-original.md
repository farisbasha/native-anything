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

## contrib.pack.07 A permissive licence, or a copyleft one the port carries
- when: type=pack, step=choose
- level: must
- check: rwa pack done <id>

The original should be MIT, Apache-2.0, BSD or ISC, in a LICENSE file at the pinned commit. If a stack has no permissive
originals (WordPress is GPL), a copyleft one may do: PREREG.md names its SPDX id, a script of the example folder
fetches it at its pin, and that folder's own LICENSE names the original's licence.
Do:    write the SPDX id in PREREG.md.
Don't: copy a copyleft example into the rest of the pack or `src/`.
Why:   a port of copyleft code may be derived work; `examples/` never ships on npm.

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
