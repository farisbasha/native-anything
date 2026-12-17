import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, it } from 'node:test';

import { detectStacks } from '../../src/core/detect/engine.js';
import { pickStack } from '../../src/core/detect/pick.js';
import { pickAdapter, ROUTE_READERS } from '../../src/core/frameworks/index.js';
import { assess } from '../../src/modes/app/assess.js';
import { CASES } from './cases.js';

// One detection brain: rwa assess, rwa routes and rwa inventory pick their project through the detector registry, so
// they can never disagree with rwa detect about what a folder is.

const repo = path.resolve(import.meta.dirname, '../../..');
const fx = (name: string) => path.join(repo, 'test/fixtures/detect', name);
const cli = path.join(repo, 'dist/src/cli.js');
const run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });

describe('one detection brain: assess agrees with detect on every fixture', () => {
  for (const c of CASES) {
    it(c.fixture, () => {
      const stacks = detectStacks(fx(c.fixture)).stacks;
      const r = assess(fx(c.fixture));
      if (stacks.length === 0) {
        assert.equal(r.project.kind, 'unknown');
        return;
      }
      const ids = stacks.map((s) => `${s.dir} ${s.frameworkId}`);
      assert.ok(
        ids.includes(`${r.project.foundIn} ${r.project.frameworkId}`),
        `assess picked ${r.project.foundIn} ${r.project.frameworkId}; detect found ${ids.join(', ')}`,
      );
      // An app or service in the folder itself wins, as it always has for assess.
      const root = stacks.find((s) => s.dir === '.' && s.kind !== 'library' && s.kind !== 'monorepo-part');
      if (root) assert.equal(r.project.frameworkId, root.frameworkId);
      const others = r.project.alsoFound.length + 1;
      assert.equal(others, stacks.length, 'every stack detect found is listed by assess');
    });
  }

  it('Nuxt is never Vue: not in assess, routes or inventory', () => {
    const r = assess(fx('nuxt'));
    assert.equal(r.project.kind, 'nuxt');
    assert.equal(r.project.frameworkId, 'nuxt');
    assert.doesNotMatch(r.project.label, /vue/i);
    assert.deepEqual(r.project.versions, ['Nuxt 3.14.0']);
    assert.doesNotMatch(JSON.stringify(r), /"(vue|Vue)"/);
    assert.equal(pickAdapter(fx('nuxt')), undefined);
    const routes = run('routes', fx('nuxt'));
    assert.equal(routes.status, 1);
    assert.match(routes.stderr, /Nuxt in \./);
    const inv = run('inventory', fx('nuxt'), '--out', path.join(repo, 'dist/tmp-one-brain'));
    assert.equal(inv.status, 1);
    assert.match(inv.stderr, /React Native \/ Expo apps; detected here: Nuxt in \./);
  });
});

describe('one detection brain: routes and inventory follow the registry', () => {
  for (const c of CASES) {
    const reader = c.expect.find((e) => e.startsWith('. ') && ROUTE_READERS[e.split(' ')[1]]);
    it(`${c.fixture}: route reader ${reader ? ROUTE_READERS[reader.split(' ')[1]] : 'none'}`, () => {
      const a = pickAdapter(fx(c.fixture));
      assert.equal(a?.id, reader ? ROUTE_READERS[reader.split(' ')[1]] : undefined);
    });
  }

  it('inventory finds the React Native app of a monorepo', () => {
    const p = pickStack(
      path.join(repo, 'test/fixtures/assess/monorepo'),
      (s) => s.frameworkId === 'react-native-expo',
    );
    assert.equal(p.stack?.dir, 'apps/mobile');
  });

  it('routes points at the readable app of a monorepo', () => {
    const r = run('routes', fx('monorepo-turbo'));
    assert.equal(r.status, 1);
    assert.match(r.stderr, /Found a readable app in apps\/web: rwa routes .*apps\/web/);
  });
});
