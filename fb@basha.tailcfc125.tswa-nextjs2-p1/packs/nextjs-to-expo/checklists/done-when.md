---
when: phase=prove|signoff, mode=app
level: must
check: G18
evidence: packs/nextjs-to-expo/proof/README.md
---
# Done when

- done-when.01 `rwa web compare` prints **PASS** for every state in scope on a fresh capture of both sides, with the default tolerances.
- done-when.02 The noise floor is measured: `--noise` with a second capture of each side.
- done-when.03 You wrote down what the check does not cover (scrolling, dark mode, animation, behaviour after the first frame, iOS, SSR and streaming) and tested those another way.
- done-when.04 Every mapping row in `MAPPING.md` is marked proven (a state shows it) or docs-only (nothing measured it).
- done-when.05 An ignore rule exists only for system UI, with its reason in the report.
