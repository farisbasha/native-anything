---
when: phase=plan|scaffold, mode=web
level: should
check: review
evidence: packs/vue-to-react/proof/results/parity-report.v0.json
---
# Before the port

- pre-port.01 The Vue app builds and runs; note the Vue, router and store versions
- pre-port.02 You read `router` and listed every route, with its params and guards
- pre-port.03 You listed the states to compare per route (first load, empty, with data, signed in) and wrote them as a flow file
- pre-port.04 Hash or history mode is noted; flow `start` values match it
- pre-port.05 The data source is deterministic: a local mock API, fixtures or seeded storage, the same for both apps
- pre-port.06 External hosts (fonts, icons, avatars, analytics) are either vendored, mocked or knowingly left in both builds
- pre-port.07 The global stylesheet and `public/` assets are copied unchanged into the React project
- pre-port.08 Both viewports are chosen: one phone profile and one desktop profile
- pre-port.09 The original is captured twice (a second run into another folder) so a noise floor exists
- pre-port.10 Point the Vue build at the mock through build-time environment variables (an API host); the Vue app's source files stay as they are.
