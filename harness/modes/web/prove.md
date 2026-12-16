---
when: phase=prove, mode=web
---
# Web mode: prove

`rwa prove <unit>` captures the state on both builds and runs the compare the plan promised. `rwa web report` folds the results into one parity report.

## web.prove.01 Compare captures from the same machine and run
- level: must
- check: G15

Capture the original and the port in the same run, on the same machine, with the same Chrome.
Do: capture both into `out/<device>/orig` and `out/<device>/port` in one session.
Don't: compare a port capture from your laptop with an original capture from CI.
Why: fonts and browser builds change pixels.

## web.prove.02 Read the diff images
- level: should
- check: review

Run `rwa web compare <orig> <port> --pixel --diff-dir <dir>` and open the image of each failing state: it shows where the pixels differ.

## web.prove.03 Use the measured budget
- level: must
- check: `rwa waivers audit` exits 0

The allowed pixel count comes from `--noise`. A larger budget needs `--max-diff-px <n> --justification "<why>"` and shows in the audit.
Do: keep the measured 0 px budget on a clean original.
Don't: pass `--tolerant` to a same-browser pair.
Why: `--tolerant` uses default thresholds that miss a one-word change.
