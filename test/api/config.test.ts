import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  ApiConfigError,
  expandEnv,
  findApiConfig,
  loadApiConfig,
  parseApiConfig,
} from '../../src/modes/api/config.js';

const minimal = () => ({
  title: 'T',
  old: { name: 'gin', baseUrl: 'http://127.0.0.1:1/', reset: 'true' },
  new: { name: 'express', baseUrl: 'http://127.0.0.1:2' },
  corpus: [{ kind: 'bruno', path: 'x' }],
});

describe('api config', () => {
  it('fills defaults for a minimal config', () => {
    const c = parseApiConfig(minimal(), '/r');
    assert.equal(c.old.baseUrl, 'http://127.0.0.1:1');
    assert.equal(c.probes.enabled, true);
    assert.equal(c.noiseRuns, 1);
    for (const h of ['content-type', 'www-authenticate', 'allow', 'location', 'access-control-allow-origin'])
      assert.ok(c.normalise.headers.includes(h), h);
    assert.equal(c.normalise.body.ids, true);
    assert.equal(c.matrix.enabled, true);
    assert.ok(c.outDir.startsWith('/r'));
  });

  it('reports every problem at once', () => {
    const bad = { old: { baseUrl: 'ftp://x' }, new: {}, corpus: [] };
    try {
      parseApiConfig(bad, '/r');
      assert.fail('should throw');
    } catch (e) {
      assert.ok(e instanceof ApiConfigError);
      assert.ok(e.problems.some((p) => p.includes('$.old.baseUrl')));
      assert.ok(e.problems.some((p) => p.includes('$.new.baseUrl: is required')));
      assert.ok(e.problems.some((p) => p.includes('$.corpus')));
    }
  });

  it('rejects identical base URLs and a clock header without a clock', () => {
    const c = minimal();
    c.new.baseUrl = c.old.baseUrl;
    assert.throws(() => parseApiConfig({ ...c, determinism: { clockHeader: 'X-Now' } }, '/r'), /must differ/);
  });

  it('expands env placeholders with and without default, and fails on unset variables', () => {
    assert.equal(expandEnv('a-$' + '{X}-$' + '{Y:-d}', { X: '1' }), 'a-1-d');
    const c = { ...minimal(), db: undefined, title: '$' + '{NOPE_NOT_SET}' };
    assert.throws(() => parseApiConfig(c, '/r', {}), /NOPE_NOT_SET/);
  });

  it('validates db: logical tables need SQL on both sides', () => {
    const c = {
      ...minimal(),
      db: {
        logical: { users: { key: ['username'] } },
        old: { connection: { kind: 'sqlite', path: 'a.db' }, tables: { users: 'select 1' } },
        new: { connection: { kind: 'postgres' }, tables: { other: 'select 1' } },
      },
    };
    assert.throws(
      () => parseApiConfig(c, '/r'),
      (e: unknown) => e instanceof ApiConfigError && e.problems.some((p) => p.includes('"users"')),
    );
  });

  it('accepts roles, waivers and sinks', () => {
    const c = parseApiConfig(
      {
        ...minimal(),
        sinks: { smtp: {}, settleMs: 10 },
        roles: [{ name: 'alice', headers: { Authorization: 'Token {{tok}}' } }],
        waivers: [{ id: 'w1', reason: 'known', category: 'status' }],
      },
      '/r',
    );
    assert.equal(c.roles[0].name, 'alice');
    assert.equal(c.sinks?.settleMs, 10);
    assert.equal(c.waivers[0].category, 'status');
    assert.throws(
      () => parseApiConfig({ ...minimal(), roles: [{ name: 'anon', headers: {} }] }, '/r'),
      /built in/,
    );
    assert.throws(
      () =>
        parseApiConfig(
          {
            ...minimal(),
            waivers: [
              { id: 'a', reason: 'x' },
              { id: 'a', reason: 'y' },
            ],
          },
          '/r',
        ),
      /duplicate waiver/,
    );
  });

  it('finds the config upwards and loads the api section of the main config', () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-api-cfg-'));
    const sub = path.join(d, 'a/b');
    fs.mkdirSync(sub, { recursive: true });
    fs.writeFileSync(path.join(d, 'rewrite-anything.config.json'), JSON.stringify({ api: minimal() }));
    const f = findApiConfig(sub);
    assert.equal(f?.section, 'api');
    assert.equal(loadApiConfig(undefined, sub).title, 'T');
    fs.writeFileSync(
      path.join(sub, 'rewrite-anything.api.json'),
      JSON.stringify({ ...minimal(), title: 'own' }),
    );
    assert.equal(loadApiConfig(undefined, sub).title, 'own');
    assert.throws(() => loadApiConfig('nope.json', d), /not found/);
    fs.rmSync(d, { recursive: true });
  });
});
