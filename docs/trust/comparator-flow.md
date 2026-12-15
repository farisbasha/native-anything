# Comparator conformance: flow

Behavioural flows: the same Maestro flow on original and port, screen and element tree compared at every checkpoint like a screen; a step that fails on the port is a finding.

Planted defects caught: **5/5 (100%)**. False alarms: 0/2 benign probes, 0/1 clean inputs.

## Planted defects

| id | what | size | result |
|---|---|---|---|
| wrong-screen | The port shows a different screen at a checkpoint | checkpoint screen and tree replaced by another checkpoint of the port | caught (1/1) |
| step-failed | A step fails on the port (button or screen missing) | the port run stops before the middle checkpoint | caught (1/1) |
| element-missing | An element of the original is missing at a checkpoint | one labelled element removed from the port tree (pixels identical) | caught (1/1) |
| element-moved | An element sits 6 pt lower than in the original | one element and its pixels moved 6 pt down | caught (1/1) |
| modal-left-open | A dialog covers the middle of the screen at a checkpoint | a flat grey box over 40 % of the screen height | caught (1/1) |

## Benign probes (must not fail)

| id | what | size | result |
|---|---|---|---|
| benign-dither (probe) | Colour dither of +-2 levels on every port capture | deterministic noise of at most 2 levels per channel | false-alarm (0/1) |
| benign-status-bar | Clock and battery differ in the status bar | noise inside the masked status bar of every capture | ok (1/1) |
| benign-extra-nodes | The port tree lists more nodes | one extra labelled node per checkpoint | ok (1/1) |

## Limits

- Synthetic inputs: the five recorded Streakly final-state screens (iPhone 16 simulator, light mode) stand in for the checkpoints of one flow. No recorded flow run exists in the repository yet; the numbers measure the comparison, not Maestro or the platform drivers.
- Edits are applied to recorded pixels and trees; a real defect also changes what the flow can do, which only a live run shows (docs/flows.md, "Evidence").
- Planted magnitudes are fixed in src/modes/app/flows/kit.ts and are never tuned to raise the catch rate.
