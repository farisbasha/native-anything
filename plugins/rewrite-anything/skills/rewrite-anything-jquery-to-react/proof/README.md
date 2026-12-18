# Proof

Two applications: a multi-page jQuery job board, pre-registered in [PREREG.md](PREREG.md) before the port was written (this page),
and EmpAdmin, a one-page admin with a Bootstrap 3 modal and pagination.js ([examples/empadmin/README.md](../examples/empadmin/README.md)). The
pack's status comes from the proof ledger (`rwa ledger show jquery-to-react`), written only by the hosted run on `main`; nothing on
this page is that run.

## Newest ledger run of the first application: pass, 36 of 36

[results/ledger-50101104715.proof-report.v0.json](results/ledger-50101104715.proof-report.v0.json) is the report of run 50101104715 on `main`, after the
hydration fix (#449): 36 of 36, noise floor 0 px, attested. Its runner image (20261129) and Chrome (158.0.8127.88) differ from the
runs before it (20261214, 159.0.8154.58).

## The run before it: fail, 35 of 36

[results/ledger-50076864470.proof-report.v0.json](results/ledger-50076864470.proof-report.v0.json) is the report of run
50076864470 on `main`, the first ledger run recorded without `app` (the earlier 36 of 36, run 50051469800, was recorded with
`app: job-listing` by mistake, #435). Same port tree, Chrome and runner image as that run; `signup` at phone size differs from the
original by sub-pixel anti-aliasing in the button label (1 px at the check's scale), while desktop and every other state match at 0 px. Cause (PORT-LOG 22 and 23, rule `dom.24`): React re-wrote the inputs' `type`, `name` and `value` while hydrating, and the
repaint landed after the first paint on that run's machine; the 36 of 36 runs passed partly by luck. Fixed in the port; the hosted
previews of the fix are below.

## First complete local run (kept as it is)

macOS, Chrome 159.0.8154.60, node 22, React 19, Vite 6, running clock, mock reset before each capture run, photo placeholders on both
sides. The whole port was written first and compared once, as the pre-registration requires.
[results/first-local-run.txt](results/first-local-run.txt) is the summary and
[results/first-local-run.proof-report.v0.json](results/first-local-run.proof-report.v0.json) the report.

| | phone 384 x 762 | desktop 1280 x 900 |
|---|---|---|
| states passing structure, replica and console | 18 of 18 | 18 of 18 |
| worst pixel difference | 0 px | 0 px |
| noise floor (original against itself) | 0 px | 0 px |

36 of 36, with nothing fixed after the run. The port was written from the DOM the original renders in all 18 states (every
element, text node and inline style, dumped from Chrome), not only from its templates: the rows that this needed are `dom.13` to
`dom.19` and `ajax.08`, each with its port-log entry.

## Hosted previews (pull request, not the ledger)

GitHub-hosted ubuntu, judge and port at the pull request. A preview never writes the ledger; the entry comes from the run on `main`.

| Run | Port | Result |
|---|---|---|
| 50036061205 | as first written | 33 of 36: `signin`, `signup`, `signin-empty-submit` at phone size, 1 to 44 px in the button label |
| 50041615288 | + the original's whitespace text nodes on those pages | 33 of 36, the same pixels (hypothesis refuted) |
| 50046629128 | + sign-in and sign-up pre-rendered and hydrated (`dom.20`) | **36 of 36**, noise floor 0 px |
| 50085611913 | + hydration writes no input attribute (`dom.24`) | **36 of 36**, noise floor 0 px |
| 50094586479 | the same port, again | **36 of 36**, noise floor 0 px |

The cause was bisected on Linux (port log entries 20 and 21): the port's own DOM saved as static HTML matches at 0 px, while the same
DOM built by a script after load is drawn a sub-pixel off at a phone's scale. macOS showed nothing; only the hosted run did.

## Planted defects

[DEFECTS.md](DEFECTS.md): **10 of 14 caught** (local run, and the same on the hosted re-run 50394400374), 7 of them behaviour (a carousel arrow, the sign-in guard, a fade, the request encoding,
a list not emptied, a missing message, a sign-up as admin), with an unchanged control copy that passes. The 4 misses are explained
there: each changes nothing the flow's states show.

## Not covered

From the pre-registration: the content of the three carousel photographs (replaced by placeholders on both sides), messages shown
with `alert()`, the carousel's automatic slide every 5 seconds, scrolling, hover and focus styles, other browsers, the real
json-server, a modal and a date picker (the modal is covered by the second application). Learned while porting:

- markup inside API text (`dom.19`): the original renders it as HTML, the port as text; the fixtures have none;
- the carousel's keyboard and touch controls (Bootstrap's `keyboard` and `touch` options) are not ported and not compared;
- a select's shown text is checked by pixels only (the element tree does not hold it);
- planted defects at desktop size only; a non-admin sign-in, the detail page after an update and a dashboard load after logout are
  not in the flow (the three behaviour misses).
