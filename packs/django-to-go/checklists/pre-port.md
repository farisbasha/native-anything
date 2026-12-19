---
when: phase=plan|scaffold, mode=api
level: should
check: review
evidence: packs/django-to-go/proof/PORT-LOG.md
---
# Before the port

- pre-port.01 The original builds from a pinned commit and runs with its own PostgreSQL, Django's migrations included.
- pre-port.02 You read `config/urls.py`: the exception handlers decide every status the port must give (`routing.04`, `routing.05`).
- pre-port.03 You read `MIDDLEWARE` in `config/settings.py`: each entry adds headers to every answer (`headers.*`).
- pre-port.04 You read each input schema with its validators and their order (`ninja.05`).
- pre-port.05 You know which calls are side effects (mail, webhooks) and the proof captures them with sinks (`effects.*`).
- pre-port.06 `proof/PREREG.md` is committed before any port file.
