# Done when

A state is done when `rwa web compare` prints **PASS** for it on fresh captures of both sides at every viewport you
promised, with the default tolerances. Replica mode (`--pixel`) is a second, stricter question: try it first, report it
separately, and fall back to the structural result only where pixels cannot match (a different text engine, a changed font).

- Noise floor measured: each side captured twice, `--noise` passed
- Seeded defects caught: a missing text, a wrong colour and a shifted block each make the compare fail
- No tolerance widened by hand and no ignore rule added to hide a difference
- Behaviour was checked another way (the app's own tests, or a scripted click-through), because the compare only sees the first paint
- The report lists what is not covered: scrolling, hover and focus, animations, dark mode, other browsers
