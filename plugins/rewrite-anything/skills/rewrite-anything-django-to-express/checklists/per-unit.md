# Per endpoint group

- The original route, schema, model methods and helpers were read before the handler was written.
- Checks run in the original order: auth, validation, lookup, permission, write, side effect.
- Error bodies use the same envelope, key and wording as the original, and the same HTML page where it sends HTML.
- Output keys, `null` for blank strings and the date format match a captured response.
- The database write touches the same tables and columns as the original, in the same order.
- Mail and webhook payloads are byte for byte the same, and sent only when the original sends them.
- A unit test covers each rule that needs a value made by Django (hash, token, slug).
- `rwa parity api --no-probes --noise-runs 0` shows no counted finding for the group.
- Every difference kept on purpose is a decision in `MAPPING.md` and a waiver with a reason.
