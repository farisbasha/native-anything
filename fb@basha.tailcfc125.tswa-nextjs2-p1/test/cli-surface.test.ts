import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { HELP } from '../src/cli-help.js';
import { OPTIONS } from '../src/cli-options.js';
import { COMMANDS } from '../src/commands/index.js';

// The public CLI surface (commands, flags, usage lines) and the contract files (schemas and their required fields)
// are pinned in test/expected/cli-surface.json. Changing any of them on purpose means regenerating the snapshot in
// the same pull request, which makes the change visible in review and in the changelog:
//   UPDATE_SURFACE=1 npm test && npx biome format --write test/expected   (see docs/policies/versioning.md)
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const snapshotFile = path.join(root, 'test', 'expected', 'cli-surface.json');

export function currentSurface() {
  const usage = HELP.split('\n')
    .filter((l) => /^ {2}rwa /.test(l))
    .map((l) => l.trim().split(/ {2,}/)[0]);
  const flags = Object.fromEntries(
    Object.entries(OPTIONS)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, o]) => {
        const spec = o as { type: string; multiple?: boolean; short?: string };
        return [name, `${spec.type}${spec.multiple ? '[]' : ''}${spec.short ? ` -${spec.short}` : ''}`];
      }),
  );
  const schemaDir = path.join(root, 'src', 'core', 'schema');
  const schemas = Object.fromEntries(
    fs
      .readdirSync(schemaDir)
      .filter((f) => f.endsWith('.json'))
      .sort()
      .map((f) => {
        const s = JSON.parse(fs.readFileSync(path.join(schemaDir, f), 'utf8')) as { required?: string[] };
        return [f, [...(s.required ?? [])].sort()];
      }),
  );
  return {
    commands: [...Object.keys(COMMANDS), 'mcp', 'web'].sort(),
    flags,
    usage,
    schemas,
  };
}

test('the CLI surface matches the committed snapshot', () => {
  const now = currentSurface();
  if (process.env.UPDATE_SURFACE === '1') {
    fs.writeFileSync(snapshotFile, `${JSON.stringify(now, null, 2)}\n`);
    return;
  }
  const want = JSON.parse(fs.readFileSync(snapshotFile, 'utf8'));
  assert.deepEqual(
    now,
    want,
    'the CLI surface changed. If that is deliberate, run `UPDATE_SURFACE=1 npm test && npx biome format --write test/expected`, commit test/expected/cli-surface.json, ' +
      'add a changes/ fragment of type breaking (or feature) and follow docs/policies/versioning.md.',
  );
});

test('every command in the table appears in the help text', () => {
  for (const name of Object.keys(COMMANDS)) {
    assert.ok(HELP.includes(`rwa ${name}`), `rwa ${name} is not documented in the help text`);
  }
});

test('rwa prove is the command; the old name is a hidden alias that runs the same handler', async () => {
  const { HIDDEN_ALIASES } = await import('../src/commands/index.js');
  const old = ['par', 'ity'].join('');
  assert.equal(typeof COMMANDS.prove, 'function');
  assert.equal(Object.hasOwn(COMMANDS, old), false, 'never listed as a command');
  assert.equal(HIDDEN_ALIASES[old], 'prove');
  assert.doesNotMatch(HELP, new RegExp(old, 'i'));
});
