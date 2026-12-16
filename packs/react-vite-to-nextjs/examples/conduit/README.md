# Conduit: React 19 + Vite 7 to Next.js 16 (web proof folder)

The contract of this folder is [docs/web-proofs.md](../../../../docs/web-proofs.md); `web-proof.json` is its manifest. Pack:
[packs/react-vite-to-nextjs](../..). Results, seeded defects and limits: [proof/README.md](../../proof/README.md).

| File | Who runs it | What |
|---|---|---|
| `web-proof.json` | the workflow | id, pack, viewports, flow, port folder, build scripts, mock API |
| `build-original.sh` | judge job | clones the Vite app at its pinned commit, adds one line that points axios at the mock, builds the frontend workspace with `vite build` |
| `build-port.sh` | unprivileged job (no token) | builds `port/` as a static export (`out/`); the only step that runs the port's npm scripts. The mock API runs during the build because two routes list their pages from it |
| `flow.json` | both capture steps | the 11 states (hash addresses: the original is a `HashRouter` app, the port redirects them) |
| `mock-api/` | build of the port and both capture steps | the offline API both apps read (the fixtures of the Vue example, see `../../../vue-to-react/examples/LICENSE.md`); honours `limit` and `offset` |
| `gate.sh` | you, on a Linux box | all of the above in order, then the summary |
| `mutants.sh` | you | seeds defects into a copy of the port and checks each is reported |
| `port/` | built, never run on the judge | the Next.js App Router port (App Router, JavaScript, `src/app`, `src/views`) |

## What is compared

The React RealWorld app of TonyMckes (MIT, frontend folder, commit `5e127d8569b300e0a21dc2c20ea680da4967b1aa`, React 19.2, Vite 7,
react-router-dom 7 with `HashRouter`) against its Next.js port, at a phone (384 x 762 dp, 2.8125x, touch) and a desktop
(1280 x 900) viewport, 11 states each: `home`, `home-tag` (a tap on a popular tag), `article`, `profile`, `profile-favorites` (the
two child routes), `login`, `register`, `not-found` (the route outside the page shell), and the signed-in states
`home-signed-in`, `settings` and `editor` (reached through the sign-in form). Both apps read one offline mock API (`mock-api/`,
port 18095); avatars come from that mock, fonts and icons from the same third-party hosts on both sides.

## How the port was made

The router setup, the context and the hooks of the original were read, the Next.js mappings of this pack were written from
that reading and the Next.js documentation, then applied file by file: the old components keep their files and move to
`src/views/` and `src/components/`, `src/app/` holds the route folders and thin pages, `"use client"` sits on the views and the two
providers. The stylesheets, `public/` and the third-party `<link>` tags are the original's. Every difference is a rule in
[mappings/](../../mappings).

## Reproduce it

```bash
npm ci && npm run build
RWA=$PWD/dist/src/cli.js packs/react-vite-to-nextjs/examples/conduit/gate.sh /tmp/conduit-work
```

Needs node 22, git, Chrome (`CHROME_BIN`). `node scripts/web-proof/check.mjs packs/react-vite-to-nextjs/examples/conduit` validates
the folder. The hosted proof is `gh workflow run web-proof.yml -f pair=react-vite-to-nextjs-conduit`
([docs/web-proofs.md](../../../../docs/web-proofs.md)).
