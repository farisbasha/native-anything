---
when: phase=prove|signoff, mode=web
level: must
check: G18
evidence: packs/vue-to-react/proof/results/parity-report.v0.json
---
# Done when

A state is done when `rwa web compare` prints **PASS** for it on fresh captures of both sides at every viewport you
promised, with the default tolerances. Replica mode (`--pixel`) is a second, stricter question: try it first, report it
separately, and fall back to the structural result only where pixels cannot match (a different text engine, a changed font).

- done-when.01 Noise floor measured: each side captured twice, `--noise` passed
- done-when.02 Seeded defects caught: a missing text, a wrong colour and a shifted block each make the compare fail
- done-when.03 No tolerance widened by hand and no ignore rule added to hide a difference
- done-when.04 Behaviour was checked another way (the app's own tests, or a scripted click-through), because the compare only sees the first paint
- done-when.05 The report lists what is not covered: scrolling, hover and focus, animations, dark mode, other browsers
- done-when.06 An ignore rule exists only for a third-party widget, with its reason in the report.
