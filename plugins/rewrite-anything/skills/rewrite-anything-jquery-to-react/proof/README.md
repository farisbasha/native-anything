# Proof

One application so far: a multi-page jQuery job board, pre-registered in [PREREG.md](PREREG.md) before the port was written. The
pack's status comes from the proof ledger (`rwa ledger show jquery-to-react`), written only by the hosted run on `main`; nothing on
this page is that run.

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

## Planted defects

See [DEFECTS.md](DEFECTS.md).

## Not covered

From the pre-registration: the content of the three carousel photographs (replaced by placeholders on both sides), messages shown
with `alert()`, the carousel's automatic slide every 5 seconds, scrolling, hover and focus styles, other browsers, the real
json-server, a modal and a date picker. Learned while porting:

- markup inside API text (`dom.19`): the original renders it as HTML, the port as text; the fixtures have none;
- the carousel's keyboard and touch controls (Bootstrap's `keyboard` and `touch` options) are not ported and not compared;
- a select's shown text is checked by pixels only (the element tree does not hold it).
