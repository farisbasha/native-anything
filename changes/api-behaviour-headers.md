---
type: change
---
`rwa prove api` compares every response header a client acts on, not only four: CORS, `accept` and `allow`, caching
(`cache-control`, `expires`, `vary`, `pragma`), browser protections (HSTS, CSP, `x-content-type-options`, ...),
`content-type` parameters, `content-disposition`, `retry-after`; Set-Cookie comparison is on by default and compares
cookie lifetimes. `normalise.headers` now adds names to that list instead of replacing it. Proofs that passed may now
report header findings: read them as real differences.
