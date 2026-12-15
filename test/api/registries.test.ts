import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Registry } from '../../src/core/registry.js';
import { ApiConfigError, parseApiConfig } from '../../src/modes/api/config.js';
import { loadCorpus } from '../../src/modes/api/corpus/load.js';
import { IMPORTERS } from '../../src/modes/api/corpus/registry.js';
import { runSql } from '../../src/modes/api/db/query.js';
import { DB_ADAPTERS } from '../../src/modes/api/db/registry.js';
import { SinkHub } from '../../src/modes/api/sinks/hub.js';
import { SINK_TYPES } from '../../src/modes/api/sinks/registry.js';

const base = () => ({
  title: 'T',
  old: { name: 'a', baseUrl: 'http://127.0.0.1:1', reset: 'true' },
  new: { name: 'b', baseUrl: 'http://127.0.0.1:2' },
  corpus: [{ kind: 'requests', requests: [{ method: 'GET', path: '/x' }] }],
});

describe('Registry', () => {
  it('registers, finds, lists and rejects duplicates and unknown ids with the known ones listed', () => {
    const r = new Registry<{ id: string }>('thing').register({ id: 'a' }).register({ id: 'b' });
    assert.deepEqual(r.ids(), ['a', 'b']);
    assert.equal(r.get('a').id, 'a');
    assert.equal(r.find('z'), undefined);
    assert.throws(() => r.register({ id: 'a' }), /already registered/);
    assert.throws(() => r.get('z'), /unknown thing "z" \(known: a, b\)/);
  });
});

describe('built-ins are registered, nothing else is special', () => {
  it('lists every built-in kind', () => {
    assert.deepEqual(IMPORTERS.ids().slice(0, 4), ['bruno', 'openapi', 'postman', 'requests']);
    assert.deepEqual(DB_ADAPTERS.ids().slice(0, 4), ['sqlite', 'postgres', 'mysql', 'command']);
    assert.deepEqual(SINK_TYPES.ids().slice(0, 2), ['smtp', 'http']);
  });

  it('an unknown corpus kind is a config error that lists the registered kinds', () => {
    const c = { ...base(), corpus: [{ kind: 'har', path: 'x.har' }] };
    assert.throws(
      () => parseApiConfig(c, '/r'),
      (e) => e instanceof ApiConfigError && /bruno, openapi, postman, requests/.test(e.message),
    );
  });

  it('an unknown database kind is a config error that lists the registered kinds', () => {
    const c = {
      ...base(),
      db: {
        logical: { t: { key: ['id'] } },
        old: { connection: { kind: 'oracle' }, tables: { t: 'select 1' } },
        new: { connection: { kind: 'sqlite', path: 'x' }, tables: { t: 'select 1' } },
      },
    };
    assert.throws(() => parseApiConfig(c, '/r'), /sqlite, postgres, mysql, command/);
  });

  it('required connection fields come from the adapter', () => {
    const c = {
      ...base(),
      db: {
        logical: { t: { key: ['id'] } },
        old: { connection: { kind: 'sqlite' }, tables: { t: 'select 1' } },
        new: { connection: { kind: 'command', command: 'cat' }, tables: { t: 'select 1' } },
      },
    };
    assert.throws(() => parseApiConfig(c, '/r'), /db\.old\.connection\.path: is required/);
  });
});

describe('one registry line adds an extension', () => {
  it('a registered importer is parsed from the config and loaded by loadCorpus', () => {
    IMPORTERS.register({
      id: 'test-lines',
      describe: 'one request per line (test)',
      parse: (o, at, p) => {
        const pth = p.str(o, 'path', at, true);
        return pth ? ({ kind: 'test-lines', path: pth } as never) : undefined;
      },
      load: (src) => ({
        requests: ['/a', '/b'].map((path, i) => ({
          id: `t/${i}`,
          area: 't',
          name: path,
          source: 'config' as const,
          method: 'GET',
          path: `${path}?from=${(src as unknown as { path: string }).path}`,
          headers: {},
          captures: [],
        })),
        vars: { k: 'v' },
        warnings: [],
      }),
    });
    const cfg = parseApiConfig({ ...base(), corpus: [{ kind: 'test-lines', path: 'f' }] }, '/r');
    const c = loadCorpus(cfg);
    assert.deepEqual(
      c.main.map((r) => r.path),
      ['/a?from=f', '/b?from=f'],
    );
    assert.equal(c.vars.k, 'v');
  });

  it('a registered database adapter serves runSql, behind the read-only guard', async () => {
    const seen: string[] = [];
    DB_ADAPTERS.register({
      id: 'test-mem',
      describe: 'in-memory (test)',
      required: [],
      run: async (_c, sql) => {
        seen.push(sql);
        return [{ n: 1 }];
      },
    });
    assert.deepEqual(await runSql({ kind: 'test-mem' }, 'select 1;', '/'), [{ n: 1 }]);
    assert.deepEqual(seen, ['select 1']);
    await assert.rejects(runSql({ kind: 'test-mem' }, 'delete from t', '/'), /only SELECT/);
    await assert.rejects(runSql({ kind: 'nope' }, 'select 1', '/'), /unknown database kind "nope"/);
  });

  it('a registered sink type is started by the hub, its env reaches the app and its events are drained', async () => {
    let started = '';
    SINK_TYPES.register({
      id: 'test-sink',
      describe: 'test',
      create: (cfg) =>
        cfg.sinks?.extra?.['test-sink']
          ? [
              {
                label: 'test-sink',
                start: async (host) => {
                  started = host;
                },
                stop: async () => {},
                env: () => ({ RWA_TEST_SINK: 'yes' }),
                drain: () => [{ kind: 'custom', label: 'hello' }],
              },
            ]
          : [],
    });
    const cfg = parseApiConfig({ ...base(), sinks: { 'test-sink': { a: 1 } } }, '/r');
    const hub = new SinkHub(cfg);
    await hub.start();
    assert.equal(started, '127.0.0.1');
    assert.equal(hub.env().vars?.RWA_TEST_SINK, 'yes');
    assert.deepEqual(await hub.drain(), [{ kind: 'custom', label: 'hello' }]);
    await hub.stop();
  });
});
