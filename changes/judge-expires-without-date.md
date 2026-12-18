---
type: fix
---
API proofs: a cookie `Expires` (or an `Expires`/`Retry-After` date) on a response without a `Date` header is now measured from the time the harness received the response, so the same lifetime compares equal whether or not a side sends `Date` (Puma sends none), and a different or missing lifetime is still a finding. Before, such an `Expires` counted only as present.
