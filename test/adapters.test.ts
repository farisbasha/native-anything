import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import { commandLine } from '../src/commands/conformance.js';
import {
  AdapterError,
  AdapterSession,
  callOnceSync,
  closePooledSessions,
  decodeResponse,
} from '../src/core/adapters/command.js';
import { runAdapterConformance } from '../src/core/adapters/conformance.js';
import { validateDef } from '../src/core/adapters/schema.js';
import { renderAdapter, scaffoldAdapter } from '../src/core/packs/scaffold.js';
import { parseApiConfig } from '../src/modes/api/config.js';
import { loadCorpus } from '../src/modes/api/corpus/load.js';
import { runSql } from '../src/modes/api/db/query.js';
import { SinkHub } from '../src/modes/api/sinks/hub.js';

const repo = path.resolve(import.meta.dirname, '../..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-adapters-'));
after(async () => {
  await closePooledSessions();
  fs.rmSync(tmp, { recursive: true, force: true });
});

const hasSqlite = (() => {
  try {
    return typeof process.getBuiltinModule?.('node:sqlite') === 'object';
  } catch {
    return false;
  }
})();

/** Writes a throw-away adapter script and returns the command line that runs it. */
function script(name: string, body: string): string {
  const f = path.join(tmp, `${name}.mjs`);
  fs.writeFileSync(f, body);
  return `node ${f}`;
}

/** A well-behaved importer whose behaviour tests can bend with `tweak`. */
const importerSource = (tweak = '') => `
import readline from 'node:readline';
const P = 'rwa.adapter/0';
const ok = (id, result) => ({ protocol: P, id, ok: true, result });
const bad = (id, code, message) => ({ protocol: P, id, ok: false, error: { code, message } });
${tweak}
readline.createInterface({ input: process.stdin }).on('line', (l) => {
  const r = JSON.parse(l);
  let out;
  if (r.op === 'handshake') out = r.params.protocols.includes(P) ? ok(r.id, { protocol: P, kind: KIND, name: 'x', version: '1', capabilities: ['import'] }) : bad(r.id, 'unsupported-protocol', 'no');
  else if (r.op === 'import') out = r.params?.source === '/nonexistent/rwa-conformance-source' ? bad(r.id, 'not-found', 'no') : r.params?.source ? ok(r.id, { requests: [{ method: 'GET', path: '/a' }] }) : bad(r.id, 'invalid-input', 'source');
  else out = bad(r.id, 'unsupported-op', r.op);
  console.log(JSON.stringify(out));
});
`;
const KIND_DEF = "const KIND = 'importer';";

describe('protocol schema', () => {
  it('accepts a request, a response and a handshake', () => {
    assert.deepEqual(
      validateDef({ protocol: 'rwa.adapter/0', id: 1, kind: 'importer', op: 'import' }, 'Request'),
      [],
    );
    assert.deepEqual(
      validateDef(
        { protocol: 'rwa.adapter/0', id: 1, ok: false, error: { code: 'failed', message: 'x' } },
        'Response',
      ),
      [],
    );
    assert.deepEqual(
      validateDef(
        { protocol: 'rwa.adapter/0', kind: 'sink', name: 'n', version: '1', capabilities: ['start'] },
        'HandshakeResult',
      ),
      [],
    );
  });
  it('rejects a wrong protocol string, a bad kind and a request without a method', () => {
    assert.ok(validateDef({ protocol: 'rwa.adapter/1', id: 1, kind: 'importer', op: 'x' }, 'Request').length);
    assert.ok(validateDef({ protocol: 'rwa.adapter/0', id: 1, kind: 'plugin', op: 'x' }, 'Request').length);
    assert.ok(validateDef({ path: '/x' }, 'CorpusRequest').length);
    assert.ok(validateDef({ method: 'GET', path: 'http://x/y' }, 'CorpusRequest').length);
  });
  it('lets unknown properties through (v0 is additive)', () => {
    assert.deepEqual(validateDef({ method: 'GET', path: '/x', futureField: 1 }, 'CorpusRequest'), []);
  });
  it('decodeResponse names the problem', () => {
    assert.throws(() => decodeResponse('hello'), /not JSON on stdout/);
    assert.throws(
      () => decodeResponse('{"protocol":"x","id":1,"ok":true,"result":{}}'),
      /not a protocol response/,
    );
    assert.throws(() => decodeResponse('{"protocol":"rwa.adapter/0","id":1,"ok":true}'), /without a result/);
  });
  it('commandLine quotes words but keeps a single word as the line', () => {
    assert.equal(commandLine(['node a.js --x']), 'node a.js --x');
    assert.equal(commandLine(['node', 'my adapter.js', '--k=v']), "node 'my adapter.js' --k=v");
  });
});

describe('command sessions', () => {
  it('handshakes, calls, and closes by EOF', async () => {
    const s = await AdapterSession.open({
      command: script('ok', importerSource(KIND_DEF)),
      kind: 'importer',
      cwd: tmp,
    });
    assert.equal(s.handshake.kind, 'importer');
    assert.deepEqual(await s.call('import', { source: '/x' }), { requests: [{ method: 'GET', path: '/a' }] });
    await assert.rejects(s.call('nope'), (e) => e instanceof AdapterError && e.code === 'unsupported-op');
    assert.equal(await s.close(), true);
  });
  it('rejects an adapter that prints logs on stdout', async () => {
    const cmd = script('noisy', "console.log('starting up'); setInterval(() => {}, 1000);");
    await assert.rejects(
      AdapterSession.open({ command: cmd, kind: 'importer', cwd: tmp, timeoutMs: 3000 }),
      /not JSON on stdout/,
    );
  });
  it('times out a silent adapter and kills it', async () => {
    const cmd = script('silent', 'setInterval(() => {}, 1000);');
    const t0 = Date.now();
    await assert.rejects(
      AdapterSession.open({ command: cmd, kind: 'importer', cwd: tmp, timeoutMs: 400 }),
      (e) => e instanceof AdapterError && e.code === 'timeout',
    );
    assert.ok(Date.now() - t0 < 5000);
  });
  it('reports a crash with the adapter stderr', async () => {
    const cmd = script('crash', "console.error('boom: missing driver'); process.exit(3);");
    await assert.rejects(
      AdapterSession.open({ command: cmd, kind: 'importer', cwd: tmp }),
      /exited with code 3.*boom: missing driver/,
    );
  });
  it('reports a command that does not exist', async () => {
    await assert.rejects(
      AdapterSession.open({ command: 'rwa-no-such-adapter-binary', kind: 'importer', cwd: tmp }),
      (e) => e instanceof AdapterError && e.code === 'unavailable',
    );
  });
  it('refuses an adapter of the wrong kind or without the required capabilities', async () => {
    const wrong = script('wrongkind', importerSource("const KIND = 'sink';"));
    await assert.rejects(
      AdapterSession.open({ command: wrong, kind: 'importer', cwd: tmp }),
      /is a "sink" adapter/,
    );
  });
  it('one-shot sync call works and surfaces adapter errors', () => {
    const cmd = script('once', importerSource(KIND_DEF));
    assert.deepEqual(callOnceSync({ command: cmd, kind: 'importer', cwd: tmp }, 'import', { source: '/x' }), {
      requests: [{ method: 'GET', path: '/a' }],
    });
    assert.throws(
      () => callOnceSync({ command: cmd, kind: 'importer', cwd: tmp }, 'import', { source: '' }),
      /invalid-input/,
    );
  });
});

describe('conformance kit catches bad adapters', () => {
  const failing = async (cmd: string, kind: 'importer' = 'importer') => {
    const r = await runAdapterConformance({ kind, command: cmd, cwd: tmp, timeoutMs: 1500 });
    return { r, failed: r.checks.filter((c) => c.status === 'fail').map((c) => c.id) };
  };

  it('passes a correct importer', async () => {
    const r = await runAdapterConformance({
      kind: 'importer',
      command: script('good', importerSource(KIND_DEF)),
      cwd: tmp,
      source: '/x',
    });
    assert.deepEqual(
      r.checks.filter((c) => c.status === 'fail'),
      [],
    );
    assert.equal(r.verdict, 'pass');
  });

  it('fails everything when there is no handshake', async () => {
    const { r, failed } = await failing('rwa-no-such-adapter-binary');
    assert.equal(r.verdict, 'fail');
    assert.ok(failed.includes('handshake'));
  });

  it('fails an adapter that accepts a protocol version it does not speak', async () => {
    const src = importerSource(KIND_DEF).replace('r.params.protocols.includes(P) ?', 'true ?');
    const { failed } = await failing(script('anyproto', src));
    assert.deepEqual(failed, ['protocol-version']);
  });

  it('fails an adapter that answers unknown operations with ok:true', async () => {
    const src = importerSource(KIND_DEF).replace(
      "else out = bad(r.id, 'unsupported-op', r.op);",
      'else out = ok(r.id, {});',
    );
    const { failed } = await failing(script('liar', src));
    assert.ok(failed.includes('unknown-op'));
  });

  it('fails an adapter that does not exit when stdin closes', async () => {
    const { failed } = await failing(
      script('immortal', `${importerSource(KIND_DEF)}\nsetInterval(() => {}, 1000);`),
    );
    assert.deepEqual(failed, ['exits-on-eof']);
  });

  it('fails an importer that returns a request with a base URL, and one that is not deterministic', async () => {
    const withUrl = importerSource(KIND_DEF).replace(
      "{ method: 'GET', path: '/a' }",
      "{ method: 'GET', path: '/a' }, { method: 'GET', path: '/b' }",
    );
    const r1 = await runAdapterConformance({
      kind: 'importer',
      command: script('twice', withUrl),
      cwd: tmp,
      source: '/x',
      timeoutMs: 1500,
    });
    assert.equal(r1.verdict, 'pass');
    const flaky = importerSource(KIND_DEF).replace("path: '/a'", 'path: "/a" + Math.random()');
    const r2 = await runAdapterConformance({
      kind: 'importer',
      command: script('flaky', flaky),
      cwd: tmp,
      source: '/x',
      timeoutMs: 1500,
    });
    assert.ok(r2.checks.find((c) => c.id === 'import-deterministic')?.status === 'fail');
    const abs = importerSource(KIND_DEF).replace("path: '/a'", "path: 'http://x/a'");
    const r3 = await runAdapterConformance({
      kind: 'importer',
      command: script('abs', abs),
      cwd: tmp,
      source: '/x',
      timeoutMs: 1500,
    });
    assert.ok(r3.checks.find((c) => c.id === 'import-valid')?.status === 'fail');
  });

  it('skips are listed with a reason and never turn into a pass of that check', async () => {
    const r = await runAdapterConformance({
      kind: 'importer',
      command: script('noSource', importerSource(KIND_DEF)),
      cwd: tmp,
    });
    const s = r.checks.find((c) => c.id === 'import-valid');
    assert.equal(s?.status, 'skip');
    assert.match(s?.detail ?? '', /--source/);
  });
});

describe('scaffolded external adapters pass the kit out of the box', () => {
  for (const [kind, id, extra] of [
    ['importer', 'demo-list', true],
    ['db-adapter', 'demo-db', false],
    ['sink', 'demo-box', false],
  ] as const) {
    it(`${kind}`, {
      skip: kind === 'db-adapter' && !hasSqlite ? 'node:sqlite needs Node 22.5+' : false,
    }, async () => {
      const w = fs.mkdtempSync(path.join(tmp, 'sc-'));
      const r = scaffoldAdapter({ kind, id, root: w });
      const report = await runAdapterConformance({
        kind,
        command: `node ${path.join(r.dir, 'adapter.mjs')}`,
        cwd: w,
        source: extra ? path.join(r.dir, 'sample.txt') : undefined,
        golden: extra ? JSON.parse(fs.readFileSync(path.join(r.dir, 'golden.json'), 'utf8')) : undefined,
      });
      assert.deepEqual(
        report.checks.filter((c) => c.status === 'fail'),
        [],
      );
      assert.equal(report.verdict, 'pass');
    });
  }

  it('refuses an existing folder and a bad id', () => {
    const w = fs.mkdtempSync(path.join(tmp, 'sc-'));
    scaffoldAdapter({ kind: 'sink', id: 'twice', root: w });
    assert.throws(() => scaffoldAdapter({ kind: 'sink', id: 'twice', root: w }), /already exists/);
    assert.throws(() => scaffoldAdapter({ kind: 'sink', id: 'Bad_Id', root: w }), /lower-case/);
    assert.throws(() => scaffoldAdapter({ kind: 'driver' as never, id: 'x', root: w }), /kind must be/);
  });

  it('builtin scaffolds name the files and the one registry line', () => {
    const imp = renderAdapter({ kind: 'importer', id: 'har-file', builtin: true });
    assert.deepEqual([...imp.files.keys()].sort(), [
      'src/modes/api/corpus/har-file.ts',
      'test/api/importer-har-file.test.ts',
    ]);
    assert.equal(imp.registryFile, 'src/modes/api/corpus/registry.ts');
    const db = renderAdapter({ kind: 'db-adapter', id: 'mongo', builtin: true });
    assert.match(db.registryLine ?? '', /DB_ADAPTERS\.register\(mongoAdapter\)/);
    const sk = renderAdapter({ kind: 'sink', id: 'queue-tap', builtin: true });
    assert.match(sk.registryLine ?? '', /SINK_TYPES\.register\(queueTapSinkType\)/);
    for (const r of [imp, db, sk]) for (const v of r.files.values()) assert.doesNotMatch(v, /\{\{/);
  });
});

describe('examples/adapters are exactly the scaffold output (and pass the kit)', () => {
  const dir = path.join(repo, 'examples/adapters');
  for (const [kind, id] of [
    ['importer', 'request-lines'],
    ['db-adapter', 'sqlite-node'],
    ['sink', 'file-outbox'],
    ['normaliser', 'order-numbers'],
  ] as const) {
    it(id, {
      skip: kind === 'db-adapter' && !hasSqlite ? 'node:sqlite needs Node 22.5+' : false,
    }, async () => {
      for (const [k, v] of renderAdapter({ kind, id, year: '2026' }).files)
        assert.equal(
          fs.readFileSync(path.join(dir, id, k), 'utf8'),
          v,
          `${id}/${k} differs from the template: regenerate the example`,
        );
      const d = path.join(dir, id);
      const report = await runAdapterConformance({
        kind,
        command: `node ${path.join(d, 'adapter.mjs')}`,
        cwd: d,
        source:
          kind === 'importer'
            ? path.join(d, 'sample.txt')
            : kind === 'normaliser'
              ? path.join(d, 'sample.json')
              : undefined,
        golden:
          kind === 'importer' || kind === 'normaliser'
            ? JSON.parse(fs.readFileSync(path.join(d, 'golden.json'), 'utf8'))
            : undefined,
      });
      assert.equal(report.verdict, 'pass');
      assert.equal(report.summary.fail, 0);
    });
  }
});

describe('command adapters inside API mode', () => {
  const base = (extra: object) => ({
    title: 'T',
    old: { name: 'a', baseUrl: 'http://127.0.0.1:1', reset: 'true' },
    new: { name: 'b', baseUrl: 'http://127.0.0.1:2' },
    corpus: [{ kind: 'requests', requests: [{ method: 'GET', path: '/x' }] }],
    ...extra,
  });
  const ex = (id: string) => `node ${path.join(repo, 'examples/adapters', id, 'adapter.mjs')}`;

  it('a command importer feeds the corpus', () => {
    const cfg = parseApiConfig(
      base({
        corpus: [
          {
            kind: 'command',
            command: ex('request-lines'),
            source: path.join(repo, 'examples/adapters/request-lines/sample.txt'),
          },
        ],
      }),
      tmp,
    );
    const c = loadCorpus(cfg);
    assert.deepEqual(
      c.main.map((r) => `${r.method} ${r.path}`),
      ['GET /users', 'GET /users/1', 'POST /users', 'DELETE /users/1'],
    );
    assert.equal(c.main[0].source, 'command');
    assert.equal(c.main[0].area, 'users');
    assert.match(c.main[0].id, /^users\//);
  });

  it('a failing command importer says which command and why', () => {
    const cfg = parseApiConfig(
      base({ corpus: [{ kind: 'command', command: ex('request-lines'), source: '/no/such/file' }] }),
      tmp,
    );
    assert.throws(() => loadCorpus(cfg), /corpus importer .*request-lines.*not-found/);
  });

  it('config: a command source needs a command; a sink command needs a unique id', () => {
    assert.throws(
      () => parseApiConfig(base({ corpus: [{ kind: 'command' }] }), tmp),
      /corpus\[0\]\.command: is required/,
    );
    assert.throws(
      () =>
        parseApiConfig(
          base({
            sinks: {
              commands: [
                { id: 'a', command: 'x' },
                { id: 'a', command: 'y' },
              ],
            },
          }),
          tmp,
        ),
      /duplicate sink id/,
    );
  });

  it('a command sink: env reaches the app, events are attributed and drained once', async () => {
    const cfg = parseApiConfig(
      base({ sinks: { commands: [{ id: 'outbox', command: ex('file-outbox') }], settleMs: 0 } }),
      tmp,
    );
    const hub = new SinkHub(cfg);
    await hub.start();
    try {
      const file = hub.env().vars?.RWA_FILE_OUTBOX_FILE;
      assert.ok(file, 'the sink env must reach the application');
      assert.deepEqual(await hub.drain(), []);
      fs.appendFileSync(file as string, 'user created\nmail queued\n');
      const events = await hub.drain();
      assert.deepEqual(
        events.map((e) => e.label),
        ['user created', 'mail queued'],
      );
      assert.deepEqual(await hub.drain(), []);
    } finally {
      await hub.stop();
    }
  });

  it('a db adapter serves runSql through a pooled session, still behind the read-only guard', {
    skip: !hasSqlite,
  }, async () => {
    const conn = { kind: 'adapter', command: ex('sqlite-node'), options: {} };
    assert.deepEqual(await runSql(conn, "select 1 as n, 'é' as t, null as z", tmp), [
      { n: 1, t: 'é', z: null },
    ]);
    assert.deepEqual(await runSql(conn, 'select 2 as n', tmp), [{ n: 2 }]);
    await assert.rejects(runSql(conn, 'delete from t', tmp), /only SELECT/);
    await assert.rejects(runSql(conn, 'select * from missing_table', tmp), /database adapter .*failed/);
    await closePooledSessions();
  });
});

describe('the output limit of an adapter session is per call', () => {
  // normalise answers one string of params.options.mb megabytes
  const source = `
import readline from 'node:readline';
const P = 'rwa.adapter/0';
readline.createInterface({ input: process.stdin }).on('line', (l) => {
  const r = JSON.parse(l);
  const result = r.op === 'handshake'
    ? { protocol: P, kind: 'normaliser', name: 'x', version: '1', capabilities: ['normalise'] }
    : { items: [{ value: 'x'.repeat(r.params.options.mb * 1024 * 1024) }] };
  console.log(JSON.stringify({ protocol: P, id: r.id, ok: true, result }));
});
`;
  const call = (s: AdapterSession, mb: number) => s.call('normalise', { items: [], options: { mb } });

  it('many calls may add up to more than 32 MB', async () => {
    const s = await AdapterSession.open({
      command: script('out-many', source),
      kind: 'normaliser',
      cwd: tmp,
    });
    try {
      for (let i = 0; i < 4; i++) {
        const r = (await call(s, 12)) as { items: { value: string }[] };
        assert.equal(r.items[0].value.length, 12 * 1024 * 1024);
      }
    } finally {
      await s.close();
    }
  });

  it('one call over 32 MB still ends the adapter, also after earlier calls', async () => {
    const s = await AdapterSession.open({ command: script('out-one', source), kind: 'normaliser', cwd: tmp });
    try {
      await call(s, 1);
      await assert.rejects(call(s, 33), /more than 32 MB to stdout for one call/);
    } finally {
      await s.close();
    }
  });
});
