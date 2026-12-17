---
when: phase=plan|scaffold, mode=web
level: should
check: review
evidence: packs/react-vite-to-nextjs/proof/README.md
---
# Before the port

- pre-port.01 The Vite app builds; note the React, router, state-library and Vite versions
- pre-port.02 You read the router setup (`main.jsx`, route files) and listed every path, param, layout element, guard and the router mode (browser or hash)
- pre-port.03 You wrote a flow file with one state per route and the states that need input; hash addresses are written as the original has them (`/#/login`)
- pre-port.04 You listed what the app reads at load: `localStorage`, `window`, `document`, dates, random values, `import.meta.env`
- pre-port.05 The API host is a mock or a local build-time address, with the one changed line of the original recorded
- pre-port.06 Dynamic routes (`:slug`) are listed with where their values come from (the API at build time, or a server instead of an export)
- pre-port.07 The original is captured twice at a phone and a desktop size for the noise floor
- pre-port.08 Global CSS, `public/` and third-party `<link>` tags are copied unchanged, in the same order
- pre-port.09 You chose `next start` or a static export and wrote why; CSS Modules were scanned for rules without a local class (`styles.02`); the session is a cookie (`routing.16`) or browser storage (`state.04`)
