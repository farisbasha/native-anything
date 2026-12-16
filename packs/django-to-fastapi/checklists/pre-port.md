---
when: phase=plan|scaffold, mode=api
level: should
check: review
evidence: examples/api-django-to-fastapi/rig/rig.sh
---
# Before the port

- pre-port.01 The original builds and runs on this machine, in Docker, with its own PostgreSQL.
- pre-port.02 Tests of the original pass, or the failing ones are listed.
- pre-port.03 The same seed data is available to both sides.
- pre-port.04 Every route of every router is listed with its auth mode (none, required, `pass_even`), and each exception handler in `config/urls.py` with the status and body it prints.
- pre-port.05 A request for each failure kind was sent to the original and its answer written down.
- pre-port.06 `SECRET_KEY`, `DEBUG=false`, the database URL and the mail and webhook URLs are read from the environment, and the password hasher and token library are named with versions.
