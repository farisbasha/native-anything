# Notes: Backbone.js 1.1 to React 19

The first application of `backbone-to-react`, pre-registered in [../../proof/PREREG.md](../../proof/PREREG.md) before the port.

- [build-original.sh](build-original.sh): checks out ryan-roemer/backbone-testing at `b0a43817` and copies `notes-rest/app` (no
  build step); one line changes, the collection's URL, which points at the mock.
- [mock-api/server.mjs](mock-api/server.mjs): offline stand-in for `notes-rest/server.js` (Express 3, Mongoose 3.6), our own data in
  [mock-api/fixtures.json](mock-api/fixtures.json); [reset.sh](reset.sh) puts the data back before every capture run.
- [flow.json](flow.json): 25 states; the writing states come last.

The port, `web-proof.json`, `build-port.sh`, `gate.sh` and `mutants.sh` come with the port. Licences: [../LICENSE.md](../LICENSE.md).
