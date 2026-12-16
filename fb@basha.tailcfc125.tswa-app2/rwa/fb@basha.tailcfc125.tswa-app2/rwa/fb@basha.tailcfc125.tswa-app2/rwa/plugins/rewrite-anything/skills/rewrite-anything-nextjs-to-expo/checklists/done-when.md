# Done when

A state is done when `rwa web compare` prints **PASS** for it on a fresh capture of both sides (both databases
reset and seeded), with the default tolerances. A port is done when every state in scope is done, the noise floor is
measured (`--noise` with a second capture of each side), and you wrote down what the check does not cover (scrolling,
dark mode, animation, behaviour after the first frame, iOS, SSR and streaming) and tested those another way.

Mark every mapping row in `MAPPING.md` as proven (a state shows it) or docs-only (nothing measured it).
