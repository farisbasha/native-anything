---
type: feature
---
`rwa prove api`: `normalise.cookies: true` compares the `Set-Cookie` headers of every response by cookie name and attribute set (HttpOnly, Secure, SameSite, Path, Domain, Max-Age and Expires present or not; values and dates are masked). Off by default. New shared seeded-defect runner `scripts/api-proof/mutants.mjs` with a patch table per proof folder (`rig/mutants.json`) and a `restart new` rig command; the three Next.js ports now set and renew the NextAuth cookies the way the original does, and the corpus reads the third duplicate-title slug back.
