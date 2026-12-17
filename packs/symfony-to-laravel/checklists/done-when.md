---
when: phase=prove|signoff, mode=api
level: should
check: review
evidence: examples/symfony-demo/PREREG.md
---
# Done when

- done-when.01 `rwa prove api` passes at `failOn: any` on the pre-registered requests.
- done-when.02 The web proof passes every pre-registered state on both viewports.
- done-when.03 Every seeded defect is listed as caught or missed, with the reason for each miss.
