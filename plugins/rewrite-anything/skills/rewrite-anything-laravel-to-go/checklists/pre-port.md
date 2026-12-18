---
when: phase=plan|scaffold, mode=api
level: should
check: review
evidence: packs/laravel-to-go/proof/PORT-LOG.md
---
# Before the port

- pre-port.01 The original builds and runs on this machine.
- pre-port.02 Tests of the original pass, or the failing ones are listed.
- pre-port.03 The same seed data is available to both sides.
- pre-port.04 A local original on the PHP built-in server runs as one process (no `PHP_CLI_SERVER_WORKERS`), so a reset that stops its PID really restarts it with the sinks' addresses.
