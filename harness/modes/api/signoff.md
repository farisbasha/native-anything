---
when: phase=signoff, mode=api
---
# API mode: sign-off

## api.signoff.01 Report the held-out score next to the visible one
- level: must
- check: G20

`rwa signoff` replays held-out probes from a seed chosen at sign-off. Copy the visible score, the held-out score and the gap into `HANDOVER.md`.
Do: "visible 436/436, held-out 118/120, gap 2: two probes with an empty JSON body".
Don't: report only the visible score.
Why: a port fitted to the visible corpus shows up as a gap.

## api.signoff.02 Name the corpus limits
- level: must
- check: G22

List in the coverage statement the requests the corpus did not reach, every role not in `roles`, and every side effect without a sink.
Do: "Not reached: file upload on PUT /user, admin role, the nightly digest job."
Don't: write that the API is covered.
Why: the proof only covers what was replayed.
