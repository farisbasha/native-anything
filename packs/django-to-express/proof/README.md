# Proof

[proof-report.v0.json](proof-report.v0.json) is the report of the sample port (schema v0, checked with
`rwa report validate`). Board: [report.html](../../../examples/api-django-express/results/django-vs-express/report.html).

Measured 16 Dec 2026 on a Linux box with Docker: Django Ninja (c4ffein, commit `33b88f1`, plus the fixture patch)
against the Express port. 401 requests per run (166 from the RealWorld Bruno collection and the requests written
for side effects, 235 generated probes), database mapped to six logical tables and two named checks, mail and
webhook sinks, an anonymous and a second-user role with isolated write trials.

- 454 of 454 items pass; 0 counted findings. The noise floor (a second run of Django itself) differs in 0 of 401
  requests.
- Status codes are identical on every request, including 29 answers that are Django's HTML 500 page and the HTML 404
  and 405 pages. Those are OLD quirks the port copies on purpose (decision D5 in the example MAPPING.md).
- No waiver was needed.
- The planted defects are caught: see [the planted-defect board](../../../examples/api-django-express/results/planted-bugs/report.html).
- One corpus, one pair, JSON only. The limits are written in the example README.

Status comes from the proof ledger, not from this file: the latest entry is the ledger run [50296066386](https://github.com/farisbasha/rewrite-anything/actions/runs/50296066386) (`rwa ledger pull`, then `rwa pack check packs/django-to-express`). See
[the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).

## Re-proven under the stricter header comparison

The re-judge of #502 (hosted run 50185308964) failed this port on response headers (53 of 454 items passed). With
the headers of [mappings/headers.md](../mappings/headers.md), ledger run 50296066386 from `main` (entry `django-to-express/2026-12-18-50296066386`): 454 of 454.

