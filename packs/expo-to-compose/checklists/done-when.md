---
when: phase=prove|signoff, mode=app
level: must
check: G18
evidence: examples/streakly-compose/parity/parity-report.v0.json
---
# Done when

- done-when.01 `rwa parity <screen>` prints **PASS** for every screen in scope on a fresh capture (thresholds in [thresholds.md](thresholds.md)).
- done-when.02 You wrote down what the report does not cover (dark mode, scrolling, animations, behaviour) and tested those another way.
- done-when.03 `rwa report` and `rwa report convert` ran, and the proof is kept with the port.
- done-when.04 `rwa shutdown` gave the device its settings back.
- done-when.05 Masks cover only content that differs by nature (clock, live date), each listed in the config with a reason. A screen that cannot reach the threshold stays `close`, with the reason written down.
