---
when: phase=prove, mode=app
---
# App mode: prove

`rwa prove <screen>` runs `rwa parity <screen>`: build, install, seed, capture both apps, pixel diff, then element frames once pixels pass.

## app.prove.01 Read the score that counts
- level: should
- check: review

Read `ink` (mismatched pixels among pixels that are not a flat surface colour). `raw` is for reference only; a white background inflates it. A cluster over 150 px² fails even at a high ink score.

## app.prove.02 Read every cluster line as a position
- level: should
- check: review

`cluster 121 px² at [150,87 6x9] pt: native is off by dx=-2.33 dy=0.00` means move the port's element by the opposite amount (1/3 pt is one pixel at 3x). "No shift helps" means a wrong glyph, colour or size.

## app.prove.03 Treat CANDIDATE as not done
- level: must
- check: G16

`CANDIDATE` means pixels pass and frames were not read. Only `PASS` (pixels and frames) counts.
Do: run `rwa parity <screen> --frames` when you need the frame rows early.
Don't: report a CANDIDATE screen as passed.
Why: frames catch a missing accessibility label (`MISS`) and a misplaced element (`OFF`) that pixels miss.

## app.prove.04 Open the diff image when numbers are not enough
- level: should
- check: review

Each run folder holds the original, the port and `diff.png` (red counted, yellow anti-aliasing, not counted), plus `result.json`.
