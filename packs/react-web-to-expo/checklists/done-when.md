---
when: phase=prove|signoff, mode=app
level: must
check: G18
evidence: packs/react-web-to-expo/proof/README.md
---
# Done when

- done-when.00 The port launch (`port-launch.yml`) shows every route opening and every state reached, recorded in the sample's `LAUNCH.md` before the registered run.
- done-when.01 `rwa web compare` prints **PASS** for every state in scope on a fresh capture of both sides, with the default tolerances.
- done-when.02 The noise floor is measured: `--noise` with a second capture of each side.
- done-when.03 You wrote down what the check does not cover (scrolling, dark mode, animation, behaviour, iOS) and tested those another way.
- done-when.04 You seeded the port with known defects once (a missing text, a wrong colour, a shifted block) and the compare failed each one. A check that never fails proves nothing.
- done-when.05 An ignore rule exists only for system UI (a dev banner), with its reason in the report.
