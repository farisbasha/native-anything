---
type: feature
---
API proofs: two new probes reach protocol answers on every endpoint, outside `probes.maxPerRequest`: a 405 (another
method) and a 415 (the JSON body sent as `text/plain`). A shared RealWorld edge corpus
(`examples/corpora/realworld-edges.api.json`) adds mixed-case credentials, an ordered feed of three articles, tags that
are prefixes of each other and an unfavourite of a favourited article; the config-requests importer takes
`options.pathPrefix` so one corpus serves `/api` and prefix-less applications.
