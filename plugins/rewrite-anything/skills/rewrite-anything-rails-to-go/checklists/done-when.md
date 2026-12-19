---
when: phase=prove|signoff, mode=api
level: must
check: G18
evidence: packs/rails-to-go/proof/PREREG.md
---
# Done when

- done-when.01 Every unit in scope passes its check on a fresh run.
- done-when.02 You wrote down what the check does not cover and tested that another way.
- done-when.03 The report is saved next to the port.
- done-when.04 The image build runs `go vet` but not the unit tests, so every planted defect builds and reaches the judge; run `go test ./src` yourself (PORT-LOG entry 10).
