---
when: phase=plan|scaffold, mode=api
level: should
check: review
evidence: examples/symfony-demo/PREREG.md
---
# Before the port

- pre-port.01 The original builds and runs from its pinned commit, with configuration from environment variables only.
- pre-port.02 Both sides run in one PHP image, so ICU, dates and sorting come from the same libraries.
- pre-port.03 The server clock is frozen to the same moment on both sides.
- pre-port.04 The original answers the same twice in a row: an A/A run of the request list has no counted finding.
- pre-port.05 The states and requests are written down and merged before the first line of the port.
- pre-port.06 Two builds of the original on two machines write the same compiled assets (build in a tmpfs, sources extracted
  in archive order), when the port takes assets from its own build of the original.
- pre-port.07 A token of the original that looks like a JWT (`x.y.z`) and is captured: the `tokens` normaliser is off, or
  the noise floor changes from run to run.
