---
when: phase=prove|signoff, mode=web
level: must
check: G18
evidence: ../proof/PREREG.md
---
# Done when

- done-when.01 Every unit in scope passes its check on a fresh run.
- done-when.02 You wrote down what the check does not cover and tested that another way.
- done-when.03 The report is saved next to the port.
- done-when.04 The pages that must render on the server pass the check without JavaScript (`pageChecks.withoutJavaScript`).
- done-when.05 Every server route passes the API proof, its headers and its error answers (or the lack of one) included.
