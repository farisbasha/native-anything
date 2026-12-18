# Proof

Report: [proof-report.v0.json](../../../examples/api-django-to-fastapi/results/proof-report.v0.json) (schema v0, check it
with `rwa report validate <file>`), board: [report.html](../../../examples/api-django-to-fastapi/results/report.html),
agent file: `findings.json` next to them.

Measured 17 Dec 2026 on a Linux box with Docker: Django Ninja (c4ffein, commit `33b88f1`, plus the fixture patch)
against the FastAPI port. 401 requests per run (166 from the RealWorld Bruno collection and the requests written for
side effects, 235 generated probes), database mapped to six logical tables and two named checks, mail and webhook sinks,
an anonymous and a second-user role with isolated write trials.

- 454 of 454 items pass; 0 counted findings. The noise floor (a second run of Django itself) differs in 0 of 401
  requests.
- Status codes are identical on every request, including the answers that are Django's HTML 500, 404 and 405 pages.
  Those are quirks of the original the port copies on purpose (decision D5 in the example MAPPING.md).
- No waiver was needed.
- One corpus, one pair, JSON only. The limits are written in the example README.

Status comes from the proof ledger, not from this file: `rwa ledger pull`, then `rwa pack check packs/django-to-fastapi`.
See [the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).

## Re-proven under the stricter header comparison

The re-judge of #502 (hosted run 50185308964) failed this port on response headers (53 of 454 items passed). With
the headers of [mappings/headers.md](../mappings/headers.md), ledger run 50268514928 from `main` (entry `django-to-fastapi/2026-12-18-50268514928`): 454 of 454.

