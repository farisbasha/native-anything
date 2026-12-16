# Proof

[parity-report.v0.json](parity-report.v0.json) is the report of the sample port (schema v0, checked with
`rwa report validate`). Board: [report.html](../../../examples/api-laravel-express/results/laravel-vs-express/report.html).

Measured 16 Dec 2026 on a Linux box with Docker: Laravel (f1amy, commit `c14fb83`, plus the fixture patch) against
the Express port. 403 requests per run (157 from the RealWorld Bruno collection, 11 written for side effects,
235 generated probes), database mapped to six logical tables, mail and webhook sinks, an anonymous and a second-user
role with isolated write trials.

- 451 of 455 items pass; 0 counted findings. Four items are "candidate" because they are not counted: one request
  the corpus cannot send faithfully, and three that differ between two runs of Laravel itself (same-second ordering).
- Two requests that send no `Accept` header are waived on purpose: Laravel answers HTML or a redirect, the port JSON.
- The tool's own verdict is `fail` while candidates exist; the residuals are named in the example README.

Status: experimental until the report is reproduced in this project's CI. See
[the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).
