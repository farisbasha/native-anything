---
when: phase=plan|scaffold, mode=api
level: should
check: review
evidence: packs/django-to-axum/proof/PORT-LOG.md
---
# Before the port

- pre-port.01 The original builds from a pinned commit and runs with its own PostgreSQL, Django's migrations included.
- pre-port.02 You have the original's recorded answers for the whole corpus and listed every distinct error answer (`routing.05`, `ninja.*`).
- pre-port.03 You read `config/urls.py`: the exception handlers decide every status the port must give.
- pre-port.04 You read each input schema with its validators and their order (`ninja.05`).
- pre-port.05 You know which calls are side effects (mail, webhooks) and the proof captures them with sinks (`effects.*`).
- pre-port.06 The original runs on your machine too (for Django 5: Python 3.10 or newer, for example a `uv` environment), so a rule can be checked against it instead of guessed.
- pre-port.07 `proof/PREREG.md` is committed before any port file.
