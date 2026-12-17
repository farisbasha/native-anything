---
when: phase=plan|scaffold, mode=api
level: should
check: review
evidence: packs/flask-to-axum/proof/PORT-LOG.md
---
# Before the port

- pre-port.01 The original builds from a pinned commit with the dependency set it needs today (`requirements.old.txt` for an archived Flask 2.0 app) and its own SQLite file.
- pre-port.02 You have the original's recorded answers for the whole corpus and listed every distinct error answer (`routing.03`, `auth.02`).
- pre-port.03 The original runs on your machine too (a `uv` environment with the same pins), so a rule is checked against it, not guessed.
- pre-port.04 You logged the original's SQL once (`SQLALCHEMY_ECHO` in a wrapper app) and kept the statements (`data.03`).
- pre-port.05 You read the libraries in that environment (webargs, marshmallow, flask-jwt-extended, PyJWT), not their newest docs (`marsh.*`, `auth.*`).
- pre-port.06 `proof/PREREG.md` is committed before any port file.
