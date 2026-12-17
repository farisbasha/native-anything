---
when: phase=prove|signoff, mode={{mode}}
level: must
check: G18
evidence: TODO(pack) a repository path or URL: your proof report
---
# Done when

- done-when.01 Every unit in scope passes its check on a fresh run.
- done-when.02 You wrote down what the check does not cover and tested that another way.
- done-when.03 The report is saved next to the port.
- TODO(pack): add conditions a command can show, each line starting with the next id (`done-when.04`).
