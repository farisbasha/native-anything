# Done when

A screen is done when `rwa parity <screen>` prints **PASS** on a fresh capture (thresholds in
[thresholds.md](thresholds.md)). A port is done when every screen in scope is done AND you have
written down what the report does not cover (dark mode, scrolling, animations, behaviour) and
tested those another way. Run `rwa report` and `rwa report convert` to keep the proof with the port,
and `rwa shutdown` to give the device its settings back.
