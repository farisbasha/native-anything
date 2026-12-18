# Port log: backbone-to-react

Written while the port is written, not after. Each time the original surprises, the pack is silent or wrong, or a proof run finds a
difference, one entry. Card `harness/contrib/pack/3-port.md`.

## What I read

- This repository: `harness/contrib/pack.md` and its step cards, `harness/contrib/pack-web.md`, `docs/web-proofs.md`,
  `docs/web-to-web.md`, `docs/packs/WRITING-A-PACK.md`, `docs/packs/STYLE.md`, `packs/jquery-to-react/` and
  `packs/angularjs-to-react/` (closest pairs), `packs/vue2-to-vue3/proof/PREREG.md`.
- The original at `b0a43817`: every file of `notes-rest/app/js/app` and `app-rest`, `notes-rest/app/index.html`, `css/app.css`,
  `notes-rest/server.js`, the README's licence section, the headers of the vendored libraries.

## Log

- 1. While preparing the flow (before the port): the flow's `blur` action did not make the original save the edited note; `press:
  Tab` did (probe states against the mock, 19 December 2026). The flow uses Tab. Rule `events.05`.

## Turned into rules

- events.05: from entry 1

## Not turned into rules

- None yet.
