---
when: phase=prove|signoff, mode=api
level: must
check: G18
evidence: proof/PREREG.md
---
# Done when

- done-when.01 Every unit in scope passes its check on a fresh run.
- done-when.02 You wrote down what the check does not cover and tested that another way.
- done-when.03 The report is saved next to the port.
- done-when.04 `find . -path ./node_modules -prune -o -name pages -type d -print` prints nothing in the port (no Pages Router route left).
- done-when.05 `grep -rn "from 'next/router'\|next/head\|next-i18next" app components hooks lib` prints nothing in the port.
