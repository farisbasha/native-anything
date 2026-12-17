---
when: phase=plan|scaffold, mode=app
level: should
check: review
evidence: packs/react-web-to-expo/proof/README.md
---
# Pre-port checklist

- pre-port.01 `rwa doctor` shows no FAIL lines.
- pre-port.02 The web app builds and runs from a static folder, with no backend or keys needed for the states in scope.
- pre-port.03 The states are written down as a flow file and each starts from a fresh page load.
- pre-port.04 `rwa web capture` ran on the original and you looked at every screenshot.
- pre-port.05 The web window is the app area of the device that runs the port: width in dp and the height between its status bar and its navigation bar or gesture inset. The hosted emulator is `--device android-emulator-34` (384 x 808 dp; `web.device` in `ci.json`), the A22 phone `galaxy-a22-5g` (384 x 762). A reference read on a Mac differs from the run's (Linux Chrome, Roboto for `system-ui`): selects are 4 dp narrower (`form.10`) and system fonts differ.
- pre-port.06 The port has the same seed, clock and storage reset as the web driver (`mappings/determinism.md`).
- pre-port.07 You know which web-only features are out of scope (print, hover, animations) and wrote them in `MAPPING.md`.
- pre-port.08 The root of the port is padded by the top safe-area inset (`useSafeAreaInsets().top`): an Expo app draws under the status bar, the web page starts below it, and without the inset every item is one status bar height too high.
