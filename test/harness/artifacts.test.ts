import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { validateArtifact, validateArtifactFile } from '../../src/core/harness/artifacts.js';
import { routeKey, routeShape } from '../../src/core/harness/routes.js';
import { toPointer, validateAgainstDetailed } from '../../src/core/schema/validate.js';

const repo = path.resolve(import.meta.dirname, '../../..');
const fx = path.join(repo, 'test/fixtures/harness');
const cli = path.join(repo, 'dist/src/cli.js');
const codes = (v: { issues: { code: string }[] }) => v.issues.map((i) => i.code);
const read = (f: string) => JSON.parse(fs.readFileSync(path.join(fx, f), 'utf8'));

describe('harness artifacts: every schema validates its good fixture', () => {
  for (const f of ['plan.json', 'mapping.json', 'state.json', 'next.json', 'handover.json']) {
    it(f, () => {
      const v = validateArtifactFile(path.join(fx, f));
      assert.deepEqual(
        v.issues.filter((i) => i.severity === 'error'),
        [],
      );
      assert.equal(v.ok, true);
    });
  }
});

describe('rwa validate discovery (gate G1)', () => {
  it('a quote that is not in the cited file fails with quote-not-found', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-disc-'));
    try {
      fs.writeFileSync(path.join(root, 'package.json'), '{ "scripts": { "start": "node server.js" } }\n');
      const doc = {
        schema: 'rewrite-anything/discovery@0',
        stacks: [
          {
            dir: '.',
            frameworkId: 'express',
            kind: 'backend',
            status: 'confirmed',
            evidence: [{ file: 'package.json', quote: '"start"' }],
            run: {
              command: 'npm start',
              evidence: { file: 'package.json', quote: '"start": "node app.js"' },
            },
          },
        ],
      };
      const f = path.join(root, 'discovery.json');
      fs.writeFileSync(f, JSON.stringify(doc));
      const r = spawnSync(process.execPath, [cli, 'validate', f, '--json'], { encoding: 'utf8' });
      assert.equal(r.status, 1, r.stdout + r.stderr);
      const out = JSON.parse(r.stdout);
      assert.ok(
        out.issues.some(
          (i: { code: string; pointer: string }) =>
            i.code === 'quote-not-found' && i.pointer.startsWith('/stacks/0/run'),
        ),
        r.stdout,
      );
      doc.stacks[0].run.evidence.quote = '"start": "node server.js"';
      fs.writeFileSync(f, JSON.stringify(doc));
      const ok = spawnSync(process.execPath, [cli, 'validate', f, '--json'], { encoding: 'utf8' });
      assert.ok(!JSON.parse(ok.stdout).issues.some((i: { code: string }) => i.code === 'quote-not-found'));
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('rwa validate plan (gate G4)', () => {
  it('bad-plan.json lists uncovered-route with the route, and the unknown dependency', () => {
    const r = spawnSync(process.execPath, [cli, 'validate', path.join(fx, 'bad-plan.json'), '--json'], {
      encoding: 'utf8',
    });
    assert.equal(r.status, 1);
    const out = JSON.parse(r.stdout);
    const unc = out.issues.filter((i: { code: string }) => i.code === 'uncovered-route');
    assert.equal(unc.length, 1);
    assert.match(unc[0].message, /POST \/api\/users/);
    assert.ok(unc[0].fix.length > 0);
    assert.ok(
      out.issues.some(
        (i: { code: string; pointer: string }) =>
          i.code === 'unknown-dependency' && i.pointer === '/units/0/depends_on/0',
      ),
    );
  });

  it(':param and {param} are the same route', () => {
    assert.equal(routeKey('get /api/articles/:slug/'), 'GET /api/articles/{slug}');
    assert.equal(routeShape('GET /a/{id}'), routeShape('GET /a/:userId'));
  });

  it('out_of_scope with route keys covers a route', () => {
    const plan = read('bad-plan.json');
    plan.out_of_scope = [
      { what: 'sign-up', reason: 'replaced by SSO in the port', routes: ['POST /api/users'] },
    ];
    plan.units[0].depends_on = [];
    const v = validateArtifact(plan, { root: fx, file: path.join(fx, 'bad-plan.json') });
    assert.deepEqual(codes(v), []);
  });

  it('duplicate ids, reserved ids, later dependencies', () => {
    const plan = read('plan.json');
    plan.units[1].id = 'users';
    plan.units[0].depends_on = ['users'];
    plan.units.push({ ...plan.units[0], id: 'api' });
    const c = codes(validateArtifact(plan, { root: fx, file: path.join(fx, 'plan.json') }));
    for (const want of ['duplicate-unit', 'reserved-unit-id', 'dependency-order'])
      assert.ok(c.includes(want), want);
  });

  it('no discovery: a warning, not an error', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-h-'));
    fs.mkdirSync(path.join(tmp, 'old'));
    const f = path.join(tmp, 'plan.json');
    fs.writeFileSync(f, JSON.stringify(read('plan.json')));
    const v = validateArtifactFile(f);
    assert.equal(v.ok, true);
    assert.deepEqual(codes(v), ['no-discovery']);
    fs.rmSync(tmp, { recursive: true, force: true });
  });
});

describe('rwa validate mapping (gate G12)', () => {
  it('missing files, unknown units, escaping paths, rows without rules', () => {
    const v = validateArtifactFile(path.join(fx, 'bad-mapping.json'));
    assert.equal(v.ok, false);
    const c = codes(v);
    for (const want of ['file-not-found', 'unverified-row', 'unknown-unit'])
      assert.ok(c.includes(want), want);
  });

  it('a path that leaves the project is a schema error with its pointer', () => {
    const m = read('mapping.json');
    m.rows[0].target = '../outside.ts';
    const v = validateArtifact(m, { root: fx, file: path.join(fx, 'mapping.json') });
    assert.deepEqual(
      v.issues.map((i) => [i.code, i.pointer]),
      [['schema', '/rows/0/target']],
    );
  });

  it('unknown rule ids when the rules engine is wired', () => {
    const v = validateArtifactFile(path.join(fx, 'mapping.json'), { ruleExists: () => false });
    assert.deepEqual(codes(v), ['unknown-rule']);
  });

  it('unverified rows are counted as warnings', () => {
    const m = read('mapping.json');
    m.rows[0].rules = [];
    m.rows[0].unverified = true;
    const v = validateArtifact(m, { root: fx, file: path.join(fx, 'mapping.json') });
    assert.deepEqual(codes(v), ['unverified']);
  });
});

describe('schema errors carry JSON pointers', () => {
  it('unit ids with dots and slashes are escaped', () => {
    assert.equal(toPointer(['units', 'a/b', 'c~d']), '/units/a~1b/c~0d');
    const state = read('state.json');
    state.units['a.b/c'] = { state: 'nope', attempts: 0 };
    const errs = validateAgainstDetailed(
      state,
      JSON.parse(fs.readFileSync(path.join(repo, 'src/core/schema/state.v0.json'), 'utf8')),
    );
    assert.equal(errs[0].pointer, '/units/a.b~1c/state');
  });

  it('a file with no schema or an unknown one', () => {
    assert.deepEqual(codes(validateArtifact({}, { root: fx, file: fx })), ['no-schema']);
    assert.deepEqual(codes(validateArtifact({ schema: 'x@0' }, { root: fx, file: fx })), ['unknown-schema']);
  });

  it('journal lines are checked one by one', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-h-'));
    const f = path.join(tmp, 'journal.jsonl');
    fs.writeFileSync(
      f,
      `${JSON.stringify({ seq: 1, at: 'x', type: 'nope', data: {}, prev: null, hash: 'sha256:1' })}\nnot json\n`,
    );
    const v = validateArtifactFile(f);
    assert.equal(v.ok, false);
    assert.ok(v.issues.some((i) => i.code === 'bad-json' && i.pointer === '/1'));
    assert.ok(v.issues.some((i) => i.code === 'schema' && i.pointer === '/0/type'));
    fs.rmSync(tmp, { recursive: true, force: true });
  });
});
