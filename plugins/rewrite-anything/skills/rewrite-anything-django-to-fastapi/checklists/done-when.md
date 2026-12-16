---
when: phase=prove|signoff, mode=api
level: must
check: G18
evidence: examples/api-django-to-fastapi/results/proof-report.v0.json
---
# Done when

- done-when.01 Every unit in scope passes its check on a fresh run.
- done-when.02 You wrote down what the check does not cover and tested that another way.
- done-when.03 The report is saved next to the port.
- done-when.04 The noise floor (two runs of the original) is in the report and each request that differs is named.
- done-when.05 The report lists the database tables, the mails and the webhooks that were compared.
- done-when.06 The access matrix includes the write methods (`matrix.isolatedWrites: true`).
