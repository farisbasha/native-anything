# Pre-port checklist

- [ ] `rwa doctor` shows no FAIL lines.
- [ ] The web app builds and runs from a static folder, with no backend or keys needed for the states in scope.
- [ ] The states are written down as a flow file and each starts from a fresh page load.
- [ ] `rwa web capture` ran on the original and you looked at every screenshot.
- [ ] The device profile matches the phone you will capture on (width in dp, status and navigation bars).
- [ ] The port has the same seed, clock and storage reset as the web driver (`mappings/determinism.md`).
- [ ] You know which web-only features are out of scope (print, hover, animations) and wrote them in `MAPPING.md`.
