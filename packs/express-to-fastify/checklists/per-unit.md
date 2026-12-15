# Per unit

- Read the original handler and everything it calls, including middleware and model hooks.
- Port the handler with the statements in the same order.
- Run `rwa parity api` and fix one cause per run.
- Note every rule you used in `MAPPING.md`.
- Check the database table the endpoint writes: rows equal on both sides.
- Check the access matrix row of the endpoint: no door opened.
