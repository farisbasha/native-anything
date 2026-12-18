---
when: phase=prove|signoff, mode=app
level: must
check: G18
evidence: packs/gatsby-to-nextjs/proof/PREREG.md
---
# Done when

- done-when.01 Every unit in scope passes its check on a fresh run.
- done-when.02 You wrote down what the check does not cover and tested that another way.
- done-when.03 The report is saved next to the port.
- done-when.04 The web proof passes every state on both viewports with the console check, at the noise floor's pixel budget.
- done-when.05 `rwa prove api` over every address the original answers (pages with and without the trailing slash, feed, sitemaps, manifest, icons, images) reports no finding.
