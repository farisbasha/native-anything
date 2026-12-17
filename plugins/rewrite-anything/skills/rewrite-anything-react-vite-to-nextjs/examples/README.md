# Example: RealWorld (Conduit), React + Vite to Next.js

The React RealWorld "Conduit" app by TonyMckes (MIT), frontend folder, pinned at commit `5e127d8569b300e0a21dc2c20ea680da4967b1aa`:
https://github.com/TonyMckes/conduit-realworld-example-app/blob/5e127d8569b300e0a21dc2c20ea680da4967b1aa/frontend/.
React 19, Vite 7, react-router-dom 7 with a `HashRouter`, axios, markdown-to-jsx, react-paginate, two global CSS files. Nothing
is copied from it except its static files (icons, manifest, stylesheet, avatar; see [LICENSE.md](LICENSE.md)).

[conduit/](conduit) is the web proof folder: the pinned build of the original, a Next.js port written with this pack, the flow
(11 states at two viewports), the offline mock API both apps read, the seeded defects and the gate script. Results and limits:
[../proof/README.md](../proof/README.md). The folder's contract is [docs/web-proofs.md](../../../docs/web-proofs.md).

Notes for whoever builds another Vite-to-Next.js proof:

- The app's services call relative `api/...` URLs that only the Vite dev proxy resolves. `build-original.sh` adds ONE line to
  `main.jsx` that sets axios's base URL to the mock API and checks that it did.
- The repository is a full-stack workspace: install only the frontend (`npm ci -w frontend --ignore-scripts`).
- The user menu is a `div` with a click handler (not a link or a button), so a flow cannot tap it; the flow sets the hash
  address instead.

## Second application: online-tennis-shop

[tennis-shop/](tennis-shop) holds the [pre-registration](tennis-shop/PREREG.md) of a second, different application: CSS Modules,
data-router loaders, images, a sign-in cookie and `next start`. The states and the pass criteria were published before the port;
the port, its runs and what the pack got wrong are in [tennis-shop/README.md](tennis-shop/README.md).

## Third application: Actual Budget

[examples/api-react-vite-to-nextjs/actual-budget/](../../../examples/api-react-vite-to-nextjs/actual-budget) (outside the pack, which is at its
size limit) holds the [pre-registration](../../../examples/api-react-vite-to-nextjs/actual-budget/PREREG.md) of a large, hand-designed application: the web
client of [Actual](https://github.com/actualbudget/actual) (MIT, pinned), with its engine in a web worker, a desktop and a phone layout,
three themes and nested react-router tables. Its own sync-server serves a made-up budget to both sides. The states and the pass
criteria were published before the port; the port replaces the entry, the routing and the build and keeps the React components.
Results, seeded defects and what the pack got wrong: its [README](../../../examples/api-react-vite-to-nextjs/actual-budget/README.md) and
[PORT-LOG](../../../examples/api-react-vite-to-nextjs/actual-budget/PORT-LOG.md).
