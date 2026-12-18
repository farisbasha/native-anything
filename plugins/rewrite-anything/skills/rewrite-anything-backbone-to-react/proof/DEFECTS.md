# Planted defects: backbone-to-react (Notes, Backbone.js 1.1 to React 19)

The seventeen defects of [PREREG.md](PREREG.md), written before the port, each planted alone in a fresh copy of the finished port by
[examples/notes/mutants.sh](../examples/notes/mutants.sh), built like the port, captured with the proof's own flow steps (with the
writing states before it replayed from reset data) and judged against the original captured twice: **structure**, **pixel** with the
default thresholds (`--tolerant`), **strict pixel** (budget = the noise floor of the original) and the **console** check. "Caught" = at
least one check fails a state. A control row comes first: the port unchanged must pass all four.

| Id | Defect | Where | Expected finding | Result | Why missed |
|---|---|---|---|---|---|
| sort-dropped | the list keeps the API's order | port/src/App.tsx | notes: rows in another order | caught | |

How it ran: pending, the hosted run of `web-mutants.yml` on this branch.
