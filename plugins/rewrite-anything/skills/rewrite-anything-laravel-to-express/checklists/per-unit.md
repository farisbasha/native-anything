# Per route group

- Read the route, the FormRequest, the controller, the model, the resource and the policy it uses.
- Port the order of checks: auth, validation, lookup, policy.
- Port message wording and status codes before improving them.
- Port events, mail and webhooks of this group, with the same conditions.
- Run `rwa parity api` and fix one cause per iteration.
- Note every decision in `MAPPING.md`.
