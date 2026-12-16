---
when: phase=prove|signoff, mode=web
level: must
check: G18
evidence: packs/angular-to-react/proof/README.md
---
# Done when

A state is done when `rwa web compare` prints **PASS** for it on fresh captures of both sides at every viewport you promised, with
the default tolerances. Try `--pixel` first and report it separately.

- done-when.01 Noise floor measured: each side captured twice, `--noise` passed
- done-when.02 Seeded defects caught: a missing text, a wrong colour and a shifted block each make the compare fail
- done-when.03 No tolerance widened by hand and no ignore rule added to hide a difference
- done-when.04 Behaviour (forms, guards, interceptors) checked another way
- done-when.05 The report lists what is not covered, and states that this pack had no earlier proof
