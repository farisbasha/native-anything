---
when: phase=signoff
---
# Phase 7: sign-off

Run `rwa signoff`. It writes `.rewrite-anything/handover.json` (schema `handover@0`), `HANDOVER.md` and the parity report. Gates: G18 to G22.

## signoff.01 Pass or list every unit
- level: must
- check: G18

Each unit is `passed` and fresh, or `blocked` with its reason. List blocked units under exceptions in the hand-over.
Do: three passed, one blocked with "F-0031: no Fastify equivalent".
Don't: drop a blocked unit from the hand-over.
Why: a missing unit reads as a passed one.

## signoff.02 Let sign-off re-run everything
- level: must
- check: G19

`rwa signoff` captures and judges every unit again from fresh captures. Fix and prove any unit that fails there before you hand over.
Do: run `rwa signoff` on a clean tree.
Don't: hand over the result of earlier runs.
Why: the final run is the one the hand-over cites.

## signoff.03 Settle every waiver
- level: must
- check: G21

Every waiver is approved or withdrawn, and each reason is one a reader can check. `rwa waivers audit` lists them.
Do: ask the person to approve or reject each pending waiver.
Don't: sign off with a pending waiver.
Why: a pending waiver does not count, and the unit stays `waiting`.

## signoff.04 Write the coverage statement
- level: must
- check: G22

In `handover.json`, list what the proof does not reach: behaviour after the first screen, uploads, streaming, background jobs, performance, other devices and browsers. K10 applies.
Do: "Not covered: websocket /live, file uploads, load."
Don't: write "fully covered".
Why: the person needs to know what to test another way.
