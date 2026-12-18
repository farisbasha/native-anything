# Notes: Backbone.js 1.1 to React 19

The first application of `backbone-to-react`, pre-registered in [../../proof/PREREG.md](../../proof/PREREG.md) before the port.

- [build-original.sh](build-original.sh): checks out ryan-roemer/backbone-testing at `b0a43817` and copies `notes-rest/app` (no
  build step); one line changes, the collection's URL, which points at the mock.
- [mock-api/server.mjs](mock-api/server.mjs): offline stand-in for `notes-rest/server.js` (Express 3, Mongoose 3.6), our own data in
  [mock-api/fixtures.json](mock-api/fixtures.json); [reset.sh](reset.sh) puts the data back before every capture run.
- [flow.json](flow.json): 25 states; the writing states come last.
- [port/](port): the React port. One component per Backbone view in `src/App.tsx`, the five REST calls in `src/api.ts`, the original's
  stylesheets and Glyphicons font in `public/` unchanged, Showdown 0.3.1 from npm loaded as a classic script.
- [build-port.sh](build-port.sh), [gate.sh](gate.sh) (the whole proof locally), [mutants.sh](mutants.sh) (the planted defects).

## Reproduce

```bash
npm ci && npm run build
RWA=$PWD/dist/src/cli.js CHROME_BIN=/usr/bin/google-chrome packs/backbone-to-react/examples/notes/gate.sh /tmp/notes-work
```

Local result: 50 of 50 ([../../proof/README.md](../../proof/README.md)). Licences: [../LICENSE.md](../LICENSE.md).
