---
when: phase=prove|signoff, mode=app
level: must
check: G18
evidence: packs/ionic-to-expo/proof/PREREG.md (the pass criteria of the ionic-conference-app proof)
---
# Done when

- done-when.01 Every unit in scope passes its check on a fresh run.
- done-when.02 You wrote down what the check does not cover and tested that another way.
- done-when.03 The report is saved next to the port.
- done-when.04 Every registered flow runs on the port without a failed step, and each checkpoint passes like a screen (`rwa flows run`).
