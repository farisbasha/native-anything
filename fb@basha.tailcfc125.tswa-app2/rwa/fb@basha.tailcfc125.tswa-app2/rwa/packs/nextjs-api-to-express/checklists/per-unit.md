# Per route folder

- Read the handler and every function it calls (validation, mapper, session helper)
- Copy the validation schema and the database calls verbatim; change only request and response glue
- Probe the original with `curl -i`: success, validation error, not logged in, wrong owner, unknown id, bad JSON
- Keep status codes, error envelope and content type; keep odd behaviour and mark it `sic`
- Add the request and its failure paths to the corpus
- Run `rwa parity api`, fix one cause per loop
- Write the rules you used into `MAPPING.md`
