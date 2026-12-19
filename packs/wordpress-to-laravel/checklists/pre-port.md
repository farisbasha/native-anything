---
when: phase=plan|scaffold, mode=app
level: should
check: review
evidence: ../proof/PREREG.md
---
# Before the port

- pre-port.01 The original builds and runs from its pins (Docker), twice, with the same answers.
- pre-port.02 The original against itself passes every address and every state (the noise floor).
- pre-port.03 The content export of a fresh build is available to the port (`prepare-port.sh` of `packs/wordpress-to-nextjs`).
- pre-port.04 Every behaviour header the original sends is listed per kind of answer (`mappings/http.md`).
