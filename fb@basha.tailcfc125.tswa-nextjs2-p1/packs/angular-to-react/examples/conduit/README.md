# Conduit: Angular 21 to React 19 (web proof folder)

The contract of this folder is [docs/web-proofs.md](../../../../docs/web-proofs.md); `web-proof.json` is its manifest. Pack:
[packs/angular-to-react](../..). Results, seeded defects and limits: [proof/README.md](../../proof/README.md).

| File | Who runs it | What |
|---|---|---|
| `web-proof.json` | the workflow | id, pack, viewports, flow, port folder, build scripts, mock API |
| `build-original.sh` | judge job | clones the Angular app at its pinned commit, points its one API line at the mock, builds it with `ng build` |
| `build-port.sh` | unprivileged job (no token) | builds `port/`; the only step that runs the port's npm scripts |
| `flow.json` | both capture steps | the 10 states |
| `mock-api/` | both capture steps | the offline API both apps read (the fixtures of the Vue example, see `../../../vue-to-react/examples/LICENSE.md`) |
| `gate.sh` | you, on a Linux box | all of the above in order, then the summary |
| `mutants.sh` | you | seeds defects into a copy of the port and checks each is reported |
| `port/` | built, never run on the judge | the React port (`npm run build` first fetches the Conduit logo from the pinned commit of the RealWorld project, hash-checked) |

## What is compared

The Angular RealWorld app (MIT, commit `a7a19c511b0b25aab1d929a4c0fe6ba55aaeff5c`, Angular 21.2, zoneless, standalone components)
against its React port, at a phone (384 x 762 dp, 2.8125x, touch) and a desktop (1280 x 900) viewport, 10 states each: `home`,
`home-tag` (a tap on a popular tag, client-side navigation), `article`, `profile`, `profile-favorites` (the two child routes),
`login`, `register`, and the signed-in states `home-signed-in`, `settings` and `editor` (reached through the sign-in form). Both
apps read one offline mock API (`mock-api/`, port 18095); avatars come from that mock, fonts and icons from the same third-party hosts on
both sides. The sample has no `**` route, so there is no not-found state.

## How the port was made

The structure of the original was read from its sources and from the DOM of the built app (the host elements, the text nodes,
the classes). The port keeps the Angular host elements as custom elements, writes every text with the spaces and nodes the
templates produce, and reads the same mock API through a small fetch module that does what the three interceptors do. The
stylesheet and the SVG assets are the original's, unchanged. What each decision cost or saved is in
[mappings/what-the-check-sees.md](../../mappings/what-the-check-sees.md).

## Reproduce it

```bash
npm ci && npm run build
RWA=$PWD/dist/src/cli.js packs/angular-to-react/examples/conduit/gate.sh /tmp/conduit-work
```

Needs node 22, git, Chrome (`CHROME_BIN`). `node scripts/web-proof/check.mjs packs/angular-to-react/examples/conduit` validates
the folder. The hosted proof is `gh workflow run web-proof.yml -f pair=angular-to-react-conduit` ([docs/web-proofs.md](../../../../docs/web-proofs.md)).
