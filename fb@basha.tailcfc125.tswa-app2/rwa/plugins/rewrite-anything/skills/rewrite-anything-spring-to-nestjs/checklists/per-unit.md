# Per unit

- Read the controller method, the validation annotations on its parameter class, the service it calls and the mapper
  SQL behind it.
- Port the method with the statements in the same order: argument resolution (path, principal, body validation) runs
  before the method body.
- Copy the mapper SQL as it is, including joins and a missing `order by`.
- Run `rwa parity api` and fix one cause per run.
- Note every rule you used in `MAPPING.md`.
- Check the database table the endpoint writes: rows equal on both sides.
- Check the access matrix row of the endpoint: no door opened.
- If two runs of the original differ (the noise floor lists them), find the cause before you decide how to compare.
