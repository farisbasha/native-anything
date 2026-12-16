# Done when

A state is done when `rwa web compare` prints **PASS** for it on a fresh capture of both sides, with the
default tolerances. A port is done when every state in scope is done, the noise floor is measured
(`--noise` with a second capture of each side), and you wrote down what the check does not cover
(scrolling, dark mode, animation, behaviour, iOS) and tested those another way.

Seed the port with a few known defects once (a missing text, a wrong colour, a shifted block) and
confirm the compare fails each one. A check that never fails proves nothing.
