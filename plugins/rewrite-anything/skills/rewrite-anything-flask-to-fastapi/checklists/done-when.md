# Done when

- `rwa parity api` on a fresh container run reports verdict `pass`, with the noise floor measured (`noiseRuns` 1 or more).
- Every waiver in the config has a reason a reader can verify and none hides a difference between the sides.
- The same run reproduces in CI from the base commit (`docs/api-proofs.md`) and its URL is in `pack.yaml`.
- The report, the board and `findings.json` are committed next to the port.
- You wrote down what the corpus does not reach (uploads, streaming, background jobs, load, the generated OpenAPI file).
