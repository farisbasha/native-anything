#!/usr/bin/env node
// The deprecated `nativeany` command (docs/policies/versioning.md, Deprecations): the same CLI as `rwa`, with a
// one-line hint on stderr (never stdout, so --json output stays clean). The `native-anything` pointer package
// carries this command long term; this entry is removed from rewrite-anything on the schedule in the policy.
if (!process.env.REWRITE_ANYTHING_QUIET_DEPRECATION)
  console.error(
    'nativeany is deprecated: use `rwa` (or `rewrite-anything`). Keep the old name with `npm i -g native-anything`. ' +
      'Schedule: docs/policies/versioning.md#deprecations (silence with REWRITE_ANYTHING_QUIET_DEPRECATION=1).',
  );
await import('./cli.js');
