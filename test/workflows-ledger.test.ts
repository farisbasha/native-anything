import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const root = path.resolve(import.meta.dirname, '..', '..');
const wf = (n: string) => fs.readFileSync(path.join(root, '.github', 'workflows', n), 'utf8');

test('prove-publish listens to every proof workflow that uploads a ledger artifact', () => {
  const publish = wf('prove-publish.yml');
  for (const f of fs.readdirSync(path.join(root, '.github', 'workflows'))) {
    const text = wf(f);
    if (!/^\s+name: [a-z]+-proof-ledger$/m.test(text)) continue;
    const name = /^name: (.+)$/m.exec(text)?.[1].trim();
    assert.ok(name && publish.includes(`'${name}'`), `${f} (${name}) is not listed in prove-publish.yml`);
  }
});

test('the Android ledger artifact only runs for a pack config, light, all screens, off a pull request', () => {
  const text = wf('android-proof.yml');
  const guard = /Proof metadata for the ledger[\s\S]*?run: \|/.exec(text)?.[0] ?? '';
  for (const need of [
    "github.event_name != 'pull_request'",
    "env.APPEARANCE == 'light'",
    "inputs.screens == ''",
    '!inputs.probe',
    "env.LEDGER_PACK != ''",
    "inputs.structural == ''",
  ])
    assert.ok(guard.includes(need), `ledger step guard lacks ${need}`);
  assert.match(text, /name: android-proof-ledger/);
  // the pack is decided from the config and the target, never from an input of its own
  const which = /Which pack this run is a ledger proof for[\s\S]*?esac/.exec(text)?.[0] ?? '';
  assert.match(which, /\$LEDGER_COMPOSE_CONFIG\|jetpack-compose/);
  assert.match(which, /\$LEDGER_FLUTTER_CONFIG\|flutter/);
});

test('prove-publish skips branch runs and non-ledger device runs, and still fails when a proof goes missing', () => {
  const publish = wf('prove-publish.yml');
  assert.ok(
    publish.includes('github.event.workflow_run.head_branch == github.event.repository.default_branch'),
    'a proof run started on a work branch must be skipped',
  );
  // only the two device workflows may finish without a ledger artifact
  const quiet = /case "\$RUN_NAME" in\s+(.+?)\) echo "::notice::/.exec(publish)?.[1];
  assert.equal(quiet, "'iOS proof (hosted macOS)' | 'Android proof (hosted emulator)'");
  assert.match(publish, /\*\) echo "nothing to publish"; exit 1 ;;/);
});

test('no finished proof can be dropped by the publish queue or by a push that keeps failing', () => {
  const publish = wf('prove-publish.yml');
  // a group shared by all runs makes GitHub cancel the older waiting run
  assert.match(publish, /group: proof-ledger-\$\{\{ github\.event\.workflow_run\.id \|\| 'sweep' \}\}/);
  assert.match(publish, /cancel-in-progress: false/);
  const pushes =
    publish.match(
      /git push origin HEAD:refs\/heads\/proofs && exit 0[\s\S]*?done\s+echo "::error::[^\n]+\n\s+exit 1/g,
    ) ?? [];
  assert.equal(pushes.length, 2, 'both ledger pushes retry and then fail loudly');
});

test('the attestation step covers entries of a named application (folder <date>-<run>-<app>)', () => {
  const publish = wf('prove-publish.yml');
  assert.match(publish, /ledger\/\*\/\*-\$\{\{ github\.event\.workflow_run\.id \}\}\/report\.json/);
  assert.match(publish, /ledger\/\*\/\*-\$\{\{ github\.event\.workflow_run\.id \}\}-\*\/report\.json/);
});

test('no workflow uploads the whole runner temp folder (checkout writes credential files there)', () => {
  for (const f of fs.readdirSync(path.join(root, '.github', 'workflows'))) {
    const text = wf(f);
    assert.doesNotMatch(text, /path:\s*\$\{\{\s*runner\.temp\s*\}\}\s*$/m, `${f} uploads all of runner.temp`);
  }
});
