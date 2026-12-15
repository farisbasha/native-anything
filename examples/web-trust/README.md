# Recorded web captures for the web pixel conformance kit

Three screenshots of the Vue 3 Conduit app (`mutoe/vue3-realworld-example-app` at
`741c215ef0f674f90fcb03c5493a1b3a3a7f1b03`, MIT), captured with `rwa web capture --device galaxy-a22-5g` in the headless
Chrome of the Linux box (flow `packs/vue-to-react/examples/conduit/flow.json`, offline mock API). They are inputs of
`rwa conformance web-pixel`: the comparator is run on each of them against an identical copy (must pass) and against
copies with planted defects (must fail). Naming: `<state>.<device>.png`.

The table that results is committed as `docs/trust/comparator-web-pixel.json` and `.md`.
