---
when: phase=prove|signoff, mode=app
level: must
check: G18
evidence: examples/minimal-todo-compose/PREREG.md
---
# Done when

- done-when.01 Every pre-registered screen passes `rwa prove` in every pre-registered appearance on the hosted run on main, with no waiver, mask or threshold change.
- done-when.02 The planted defects were built and proved one by one (`android-proof.yml`, `defects: true`) and the caught/missed table is committed.
- done-when.03 What the proof does not cover (scrolling, gestures, other devices, locales) is written down.
- done-when.04 The proof report and the port log are committed next to the port.
