# Mappings and their evidence

Every mapping in this pack points at evidence: a proof run, a sample port, or an upstream doc.

| Mapping | What it covers | Evidence |
|---|---|---|
| [concepts.md](concepts.md) | Flask, webargs, marshmallow 2 and flask-jwt-extended 3 constructs and their FastAPI equivalents | [port](../../../examples/api-flask-to-fastapi/port), [report](../../../examples/api-flask-to-fastapi/results/proof-report.v0.json), [FastAPI docs](https://fastapi.tiangolo.com/tutorial/handling-errors/) |
| [behaviour-to-keep.md](behaviour-to-keep.md) | Quirks and bugs of the original that the port reproduces, with the evidence of each | [first run](https://github.com/farisbasha/rewrite-anything/actions/runs/49633746564), [passing run](https://github.com/farisbasha/rewrite-anything/actions/runs/49640709534) |
| [headers.md](headers.md) | flask-cors: which answers carry CORS headers and which origin they send | [port](../../../examples/api-flask-to-fastapi/port/app/cors.py), hosted re-judge run 50185308964 (#502) |
