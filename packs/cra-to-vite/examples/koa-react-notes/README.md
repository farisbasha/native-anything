# Example: Create React App to Vite (Koa-React-Notes)

The original of this proof: [Koa-React-Notes](https://github.com/johndatserakis/koa-react-notes-web) (MIT), a notes application
on Create React App 3.4 with CRACO, TypeScript, Sass with CSS Modules, Redux and React Router 5, pinned at `16036b6f`. Pack:
[packs/cra-to-vite](../..). The contract of this folder is [docs/web-proofs.md](../../../../docs/web-proofs.md).

Status: **pre-registered, not ported yet.** The states, criteria and planted defects are fixed in
[../../proof/PREREG.md](../../proof/PREREG.md). The Vite port, its build script and the proof manifest come with the port.

- [build-original.sh](build-original.sh): clones the original at its pin and builds it with its own lockfile, node 14 and the
  node-sass binding (both checked by sha256). No file of the checkout changes: the API address is `REACT_APP_API_URL` in the
  build environment.
- [mock-api/](mock-api/server.mjs): an offline stand-in for koa-vue-notes-api (MIT), the API the application was written for,
  with our own data.
- [flow.json](flow.json): the states.
