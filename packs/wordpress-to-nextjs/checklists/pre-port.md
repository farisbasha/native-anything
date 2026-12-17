---
when: phase=plan|scaffold, mode=app
level: must
check: review
evidence: examples/theme-unit-test/PREREG.md
---
# Before the port

- pre-port.01 The original builds from pinned inputs and two builds give the same pages (no clock-stamped dates left).
- pre-port.02 The address list is made from the running original (crawl, sitemaps, redirect targets, old-address variants), with the status, `Location` and `Content-Type` of each.
- pre-port.03 What is left out of the list is written down with the reason (the WordPress application itself, query strings of blocks).
- pre-port.04 Comments are closed on the original before the move, so both sides show the same read-only comments.
- pre-port.05 Third-party requests during a page load are off on both sides (avatars, embeds), or the page is left out.
- pre-port.06 The states and the address list are written and agreed before the first line of the port.
