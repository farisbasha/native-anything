---
when: phase=prove|signoff, mode=web
level: must
check: G18
evidence: proof/PREREG.md
---
# Done when

- done-when.01 Every unit in scope passes its check on a fresh run.
- done-when.02 You wrote down what the check does not cover and tested that another way.
- done-when.03 The report is saved next to the port.
- done-when.04 No `@vue/compat` in the port's dependencies, and the console check shows no Vue warning the original does not have.
