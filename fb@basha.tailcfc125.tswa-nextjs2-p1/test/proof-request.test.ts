import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const mod = (await import(path.join(root, 'scripts', 'proof-request.mjs'))) as {
  planProofs(
    files: string[],
    onBase: (f: string) => boolean,
    base: string,
    head: string,
  ): { pair: string; judge: string; port: string }[];
};

test('a proof folder that exists on the base is judged by the base, the port comes from the head', () => {
  const r = mod.planProofs(
    ['examples/api-express-to-fastify/port/index.js', 'README.md'],
    (f) => f === 'api-express-to-fastify',
    'BASE',
    'HEAD',
  );
  assert.deepEqual(r, [{ pair: 'api-express-to-fastify', judge: 'BASE', port: 'HEAD' }]);
});

test('a new proof folder is judged by its own head (a preview)', () => {
  const r = mod.planProofs(
    [
      'examples/api-express-to-hono/rig/rig.sh',
      'examples/api-express-to-hono/proof.json',
      'packs/x/pack.yaml',
    ],
    () => false,
    'BASE',
    'HEAD',
  );
  assert.deepEqual(r, [{ pair: 'api-express-to-hono', judge: 'HEAD', port: 'HEAD' }]);
});

test('only api-* folders under examples/ count, once each, sorted', () => {
  const r = mod.planProofs(
    [
      'examples/streakly-swiftui/a',
      'examples/api-b/x',
      'examples/api-a/y',
      'examples/api-b/z',
      'src/modes/api/a.ts',
      'examples/api-../x',
    ],
    () => true,
    'B',
    'H',
  );
  assert.deepEqual(
    r.map((x) => x.pair),
    ['api-a', 'api-b'],
  );
  assert.deepEqual(
    mod.planProofs(['README.md'], () => true, 'B', 'H'),
    [],
  );
});

test('the workflow runs no pull request code and the label exists', () => {
  const wf = fs.readFileSync(path.join(root, '.github/workflows/proof-request.yml'), 'utf8');
  assert.match(wf, /workflow_run:\s*\n\s*workflows: \['Proof request \(record\)'\]/);
  assert.doesNotMatch(
    wf,
    /ref:\s*\$\{\{\s*github\.event\.pull_request\.head/,
    'no checkout of the pull request',
  );
  assert.doesNotMatch(wf, /^\s+secrets:/m);
  assert.match(fs.readFileSync(path.join(root, '.github/labels.yml'), 'utf8'), /name: "run-proof"/);
});

const web = (await import(path.join(root, 'scripts', 'proof-request.mjs'))) as {
  planWebProofs(
    files: string[],
    isWeb: (d: string) => boolean,
    onBase: (d: string) => boolean,
    base: string,
    head: string,
  ): { pair: string; judge: string; port: string }[];
};

test('web proofs: a folder with a web-proof.json on the base is judged by the base, a new one by its head', () => {
  const files = [
    'packs/vue-to-react/examples/conduit/react-conduit/src/App.tsx',
    'packs/vue-to-react/examples/conduit/flow.json',
    'packs/angular-to-react/examples/realworld/web-proof.json',
    'packs/vue-to-react/pack.yaml',
    'examples/api-express-to-fastify/port/a.js',
  ];
  const isWeb = (d: string) => d.startsWith('packs/');
  const onBase = (d: string) => d === 'packs/vue-to-react/examples/conduit';
  assert.deepEqual(web.planWebProofs(files, isWeb, onBase, 'BASE', 'HEAD'), [
    { pair: 'packs/angular-to-react/examples/realworld', judge: 'HEAD', port: 'HEAD' },
    { pair: 'packs/vue-to-react/examples/conduit', judge: 'BASE', port: 'HEAD' },
  ]);
});

test('web proofs: a pack example folder without a web-proof.json is not a proof, API folders are not web proofs', () => {
  assert.deepEqual(
    web.planWebProofs(
      ['packs/x/examples/y/a.txt', 'examples/api-z/port/a.js'],
      () => false,
      () => true,
      'B',
      'H',
    ),
    [],
  );
});
