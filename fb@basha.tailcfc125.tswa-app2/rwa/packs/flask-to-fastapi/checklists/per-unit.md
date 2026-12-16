# Per unit

- Read the view, its decorators in order, the marshmallow schema (`pre_load`, `post_dump`) and the model methods it calls.
- Port the handler with the statements in the same order, including the ones that look like mistakes.
- Run `rwa parity api` and fix one cause per run.
- Note every rule you used in `MAPPING.md`.
- Check the table the endpoint writes: rows equal on both sides.
- Check the access matrix row of the endpoint: no door opened.
