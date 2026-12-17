# EmpAdmin: jQuery 3.1 to React 19 (the pack's second application)

A one-page employee admin ([asrinivas61/EmpAdmin_JqueryAjax](https://github.com/asrinivas61/EmpAdmin_JqueryAjax) at 7c35f41d, MIT):
a list rendered with Mustache and paginated by pagination.js, a Bootstrap 3 modal to add and update, search, delete with `confirm`, a
dropdown. Pre-registered in [PREREG.md](PREREG.md) (#421) before the port was written; `app: empadmin` in
[web-proof.json](web-proof.json). The pack's status comes from the proof ledger, written only by the hosted run on `main`; nothing on
this page is that run.

| File | What it does |
|---|---|
| build-original.sh | copies `EmpAdmin_jQueryAjax/` at the pinned commit and puts the logo placeholder in |
| build-port.sh | builds [port/](port/) (`npm ci`, `npm run build`) and puts the same placeholder in |
| port/ | the React port: the original's static markup as JSX, the parts jQuery writes as state, prerendered and hydrated |
| mock-api/, reset.sh | the offline json-server stand-in on port 5000 with 12 invented employees, reset before every capture run |
| flow.json | the 12 pre-registered states |
| gate.sh, mutants.sh | the local run and the planted-defect runner |
| PORT-LOG.md, DEFECTS.md | what the port taught (turned into rules or not) and the planted defects |

## Local runs before the first pass

macOS, Chrome 159, node 22, React 19, Vite 6, running clock, mock reset before each capture run (behind a proxy: port 5000 is AirPlay
on macOS). The whole port was committed before its first comparison (b10af12e). Every run is listed, none hidden:

| Run | Port | Result |
|---|---|---|
| 1 | as first written | 7 of 12 port states not captured: the flow's `a[onclick='empList()']` does not exist (PORT-LOG 2) |
| 2 | + the inline handler kept (`dom.21`) | structure and pixels 24 of 24 at 0 px; console 0 of 24, React #418 on every state (PORT-LOG 3) |
| 3 | + template whitespace removed from the body | the same: 0 of 24 on the console |
| 4 | + nothing written after `</body></html>` (`dom.22`) | **24 of 24**: structure, pixels at 0 px and a clean console, noise floor 0 px |

[results/local-run-4.txt](results/local-run-4.txt) is the summary and
[results/local-run-4.proof-report.v0.json](results/local-run-4.proof-report.v0.json) the report. Runs 1 to 3 were not kept as files.

## Hosted previews (pull request, not the ledger)

GitHub-hosted ubuntu, judge and port at the pull request. A preview never writes the ledger.

| Run | Port | Result |
|---|---|---|
| 50065494252 | as merged in #427 (the fourth local run's port) | **24 of 24**, noise floor 0 px |

The ledger entry is the run on `main` after the merge (`rwa ledger show jquery-to-react`).

## Planted defects

[DEFECTS.md](DEFECTS.md): **14 of 16 caught** at 1280 px, 10 of them behaviour (the modal's backdrop and closing, sorting, page size,
page links, search, the empty-search message, the edit form, the reload after an update, the delete, the dropdown), with an unchanged
control copy that passes. The 2 misses are behaviour the flow never reaches (a page-2 row after an add, a cancelled delete).

## Not covered

From the pre-registration: the content of the logo (placeholder on both sides), the dialogs' texts (recorded, not compared), the
sidebar's collapse button on phones, the dropdown's other links, scrolling, hover and focus styles, other browsers, the real
json-server. Learned while porting:

- a cancelled `confirm()`: the flow accepts every dialog, so the original's "removed on the server anyway" and the port's copy of it
  are not compared (DEFECTS: delete-ignores-cancel);
- what an add sends is not shown by any state (the new employee is on page 2, not opened after adding; DEFECTS: phone-not-sent);
- an input's value is checked by pixels only (the element tree names a field by its placeholder);
- the error branches (`Error occured while ...` alerts) are ported but never reached: the mock does not fail;
- the stylesheet imports Courgette and Aldrich from Google Fonts (Courgette draws the "All Employees" heading). Both sides load the
  same unchanged stylesheet from the network during a capture, so both draw the same font; a run where Google Fonts is unreachable
  compares the fallback (`cursive`) on both sides, not Courgette;
- planted defects at desktop size only.
