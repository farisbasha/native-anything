# Done when

- `rwa parity api` exits 0, or every counted finding left is a waiver with a reason.
- The noise floor is written in the report and every request that differs between two runs of the original is
  named.
- The report lists the database tables, the mails and the webhooks that were compared.
- The access matrix includes the write methods (`matrix.isolatedWrites: true`).
- A planted defect in each area it can reach (side effect, retention, access) is caught by the report.
- `rwa report validate` accepts `parity-report.v0.json` and the report is committed next to the port.
- `npm test` in the port passes.
- `MAPPING.md` lists every original file, every decision and what the replay does not cover.
