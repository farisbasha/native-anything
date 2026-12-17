# Example

The sample port lives in [examples/api-rails-to-express](../../../examples/api-rails-to-express): the JSON API of Ruby China
(MIT, commit `0bad08a`) on one side, the Express port on the other, a rig that runs both in Docker, the proof config,
the reports and the defects planted to test the checker.

Reproduce, from the repository root with Docker:

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-rails-to-express out
```

Licence: see [LICENSE.md](LICENSE.md).
