---
when: phase=plan|scaffold, mode=api
level: should
check: review
evidence: packs/django-to-go/proof/PREREG.md
---
# Before the port

- pre-port.01 The original builds and runs from its pinned commit with its own PostgreSQL and Django's migrations.
- pre-port.02 Tests of the original pass, or the failing ones are listed.
- pre-port.03 The same seed data is available to both sides.
- pre-port.04 Read `config/urls.py`, `config/settings.py` (`MIDDLEWARE`) and every `schemas.py` before the first endpoint: the exception handlers, the middleware and the validators decide most answers (`mappings/original.md`).
