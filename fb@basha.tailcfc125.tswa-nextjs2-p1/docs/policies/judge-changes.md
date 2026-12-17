# Judge changes

The judge is the part that says PASS or FAIL: the comparators, their default thresholds, built-in waivers, scoring and
normalisation defaults. Its behaviour is governed even though its code is not a public API. Trust in every report
depends on it, so a change to it carries more evidence than other changes.

This applies to a change in any of: `src/modes/app/comparators/`, `src/modes/app/structural/`,
`src/modes/app/web-pixel.ts` and `web-pixel-local.ts` (the web-to-web pixel check), `src/modes/api/compare/`, `src/core/scoring.ts`, `src/core/waivers/`, or the defaults in `src/core/config.ts`.

## Rules

1. Label the pull request `judge-change`.
2. Include the judge self-test table **before and after**. Generate it (`rwa selftest --compare docs/trust/selftest.json`),
   do not type it. The catch rate must not go down without an RFC.
3. Re-judge every committed report from its recorded inputs and list every verdict flip in the pull request.
4. A flip from pass to fail on a `verified` pack opens an issue for the pack's maintainers and starts the demotion clock.
   A flip from fail to pass needs a second reviewer.
5. **Loosening** a default needs an RFC. **Tightening** one needs the list of packs it demotes.
6. Thresholds come from a measured noise floor or a stated, repeatable run, never from one sample alone. A comparator
   tuned on a single sample cannot back `verified` until a second, held-out sample passes.
7. Every comparator ships a planted-defect set and a benign set, and its catch and false-alarm rates are committed.

Changes to these paths request the owner automatically through [.github/CODEOWNERS](../../.github/CODEOWNERS).
