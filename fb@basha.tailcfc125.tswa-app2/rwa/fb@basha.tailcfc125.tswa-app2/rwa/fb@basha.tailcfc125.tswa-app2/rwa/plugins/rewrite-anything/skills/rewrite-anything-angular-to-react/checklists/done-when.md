# Done when

A state is done when `rwa web compare` prints **PASS** for it on fresh captures of both sides at every viewport you promised, with
the default tolerances. Try `--pixel` first and report it separately.

- Noise floor measured: each side captured twice, `--noise` passed
- Seeded defects caught: a missing text, a wrong colour and a shifted block each make the compare fail
- No tolerance widened by hand and no ignore rule added to hide a difference
- Behaviour (forms, guards, interceptors) checked another way
- The report lists what is not covered, and states that this pack had no earlier proof
