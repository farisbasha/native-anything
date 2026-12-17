import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';

import { closePooledSessions } from '../../src/core/adapters/command.js';
import { runAdapterConformance } from '../../src/core/adapters/conformance.js';
import { renderAdapter, scaffoldAdapter } from '../../src/core/packs/scaffold.js';
import { capturedValues, normaliseJson, normaliseText } from '../../src/modes/api/compare/normalise.js';
import { DEFAULT_BODY_NORMALISE, parseApiConfig } from '../../src/modes/api/config.js';
import { counts } from '../../src/modes/api/findings.js';
import {
  applyCommandNormalisers,
  BATCH,
  checkNormaliseResult,
} from '../../src/modes/api/normalisers/command.js';
import { isOn, NORMALISERS, type ValueNormaliser } from '../../src/modes/api/normalisers/registry.js';
import { runApiParity } from '../../src/modes/api/parity.js';
import type { ApiConfig, BodyNormalise, Exchange, RunResult } from '../../src/modes/api/types.js';
import { type FixtureApp, startFixtureApp } from './fixture-app.js';

const repo = path.resolve(import.meta.dirname, '../../..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-normalisers-'));
after(async () => {
  await closePooledSessions();
  fs.rmSync(tmp, { recursive: true, force: true });
});

const adapter = (name: string, body: string) => {
  const f = path.join(tmp, `${name}.mjs`);
  fs.writeFileSync(f, body);
  return `node ${f}`;
};

/** A normaliser adapter whose `normalise` body is `impl` (a JS expression over `items`, returning the answer list). */
const source = (impl: string, extraOps = '') => `
import readline from 'node:readline';
const P = 'rwa.adapter/0';
const ok = (id, result) => ({ protocol: P, id, ok: true, result });
const bad = (id, code, message) => ({ protocol: P, id, ok: false, error: { code, message } });
let calls = 0;
readline.createInterface({ input: process.stdin }).on('line', (l) => {
  const r = JSON.parse(l);
  let out;
  if (r.op === 'handshake') out = r.params.protocols.includes(P) ? ok(r.id, { protocol: P, kind: 'normaliser', name: 'test-norm', version: '9', capabilities: ['normalise'] }) : bad(r.id, 'unsupported-protocol', 'no');
  else if (r.op === 'normalise') {
    const items = r.params?.items;
    if (!Array.isArray(items)) out = bad(r.id, 'invalid-input', 'items');
    else { calls++; ${extraOps} out = ok(r.id, { items: (${impl}) }); }
  } else out = bad(r.id, 'unsupported-op', r.op);
  console.log(JSON.stringify(out));
});
`;
const dropEmail = `items.map((it) => ({ value: JSON.parse(JSON.stringify(it.value), (k, v) => (k === 'email' ? undefined : v)) }))`;

describe('built-in normalisers are a registry that keeps the old behaviour', () => {
  const fx = JSON.parse(
    fs.readFileSync(path.join(repo, 'test/fixtures/api-normalise/input.json'), 'utf8'),
  ) as {
    captured: Record<string, string>;
    json: unknown[];
    text: string[];
    optionSets: Record<string, Partial<BodyNormalise>>;
  };
  const expected = JSON.parse(
    fs.readFileSync(path.join(repo, 'test/fixtures/api-normalise/expected.json'), 'utf8'),
  ) as Record<string, { json: unknown[]; text: string[] }>;
  const base: BodyNormalise = {
    ...DEFAULT_BODY_NORMALISE,
    floatTolerance: 0,
  };
  const captured = capturedValues([fx.captured]);

  for (const [name, o] of Object.entries(fx.optionSets))
    it(`output is identical to the pre-registry output: ${name}`, () => {
      const opts = { ...base, ...o };
      assert.deepEqual(
        fx.json.map((v) => normaliseJson(v, { opts, captured })),
        expected[name].json,
      );
      assert.deepEqual(
        fx.text.map((t) => normaliseText(t, { opts, captured })),
        expected[name].text,
      );
    });

  it('registers the five original rules first, in the precedence they always had, then the opt-in ones', () => {
    assert.deepEqual(NORMALISERS.ids(), ['tokens', 'uuids', 'timestamps', 'ids', 'captured', 'flight']);
    for (const n of NORMALISERS.list()) assert.ok(n.describe.length > 10, n.id);
  });

  it('a rule is on by its option, by `extra`, or by its default; an unknown id is an error that lists the known ones', () => {
    const custom: ValueNormaliser = {
      id: 'order-ref',
      describe: 'order references',
      string: () => undefined,
    };
    assert.equal(isOn(custom, base), false);
    assert.equal(isOn(custom, { ...base, extra: { 'order-ref': true } }), true);
    assert.equal(isOn({ ...custom, defaultOn: true }, base), true);
    assert.equal(isOn(NORMALISERS.get('ids'), { ...base, ids: false }), false);
    assert.throws(() => NORMALISERS.get('nope'), /unknown normaliser "nope" \(known: tokens, uuids/);
  });

  it('a registered rule runs in the comparator and is switched on from the config', () => {
    NORMALISERS.register({
      id: 'order-ref',
      describe: 'order references like ORD-123456',
      string: (v) => (/^ORD-\d+$/.test(v) ? '<order>' : undefined),
      text: (t) => t.replace(/ORD-\d+/g, '<order>'),
    });
    const cfg = parseApiConfig(
      {
        title: 'T',
        old: { name: 'a', baseUrl: 'http://127.0.0.1:1', reset: 'true' },
        new: { name: 'b', baseUrl: 'http://127.0.0.1:2' },
        corpus: [{ kind: 'requests', requests: [{ method: 'GET', path: '/x' }] }],
        normalise: { body: { 'order-ref': true } },
      },
      tmp,
    );
    assert.deepEqual(cfg.normalise.body.extra, { 'order-ref': true });
    const ctx = { opts: cfg.normalise.body, captured: { list: [] } };
    assert.deepEqual(normaliseJson({ ref: 'ORD-77', name: 'ORDER' }, ctx), { name: 'ORDER', ref: '<order>' });
    assert.equal(normaliseText('see ORD-5 now', ctx), 'see <order> now');
    // off unless asked for, and the same value still differs from a different one
    const off = { opts: DEFAULT_BODY_NORMALISE, captured: { list: [] } };
    assert.deepEqual(normaliseJson({ ref: 'ORD-77' }, off), { ref: 'ORD-77' });
    assert.notDeepEqual(
      normaliseJson({ ref: 'ORD-77', n: 1 }, ctx),
      normaliseJson({ ref: 'ORD-77', n: 2 }, ctx),
    );
  });
});

describe('normalise.commands in the config', () => {
  const cfgOf = (normalise: unknown) =>
    parseApiConfig(
      {
        title: 'T',
        old: { name: 'a', baseUrl: 'http://127.0.0.1:1', reset: 'true' },
        new: { name: 'b', baseUrl: 'http://127.0.0.1:2' },
        corpus: [{ kind: 'requests', requests: [{ method: 'GET', path: '/x' }] }],
        normalise,
      },
      tmp,
    );

  it('reads id, command, options and timeout', () => {
    const c = cfgOf({
      commands: [{ id: 'orders', command: 'node x.mjs', options: { a: 1 }, timeoutMs: 5000 }],
    });
    assert.deepEqual(c.normalise.commands, [
      { id: 'orders', command: 'node x.mjs', options: { a: 1 }, timeoutMs: 5000 },
    ]);
    assert.equal(cfgOf({}).normalise.commands, undefined);
  });

  it('refuses a missing command, a bad or duplicate id and a non-list', () => {
    assert.throws(() => cfgOf({ commands: [{ id: 'a' }] }), /commands\[0\]\.command: is required/);
    assert.throws(() => cfgOf({ commands: [{ id: 'A_b', command: 'x' }] }), /lower-case letters/);
    assert.throws(
      () =>
        cfgOf({
          commands: [
            { id: 'a', command: 'x' },
            { id: 'a', command: 'y' },
          ],
        }),
      /duplicate normaliser id/,
    );
    assert.throws(() => cfgOf({ commands: 'x' }), /must be a list/);
  });
});

describe('command normalisers rewrite copies of the bodies, in batches', () => {
  const ex = (id: string, o: Partial<Exchange>): Exchange => ({
    id,
    side: 'old',
    run: 'old',
    method: 'GET',
    path: '/x',
    reqHeaders: {},
    status: 200,
    headers: {},
    bodyText: '',
    ms: 1,
    unresolved: [],
    captured: {},
    ...o,
  });
  const run = (label: string, side: 'old' | 'new', exchanges: Exchange[]): RunResult => ({
    label,
    side,
    exchanges,
    vars: {},
    startedAt: '',
    ms: 1,
    extras: {},
  });
  const cfgWith = (command: string): ApiConfig =>
    ({ root: tmp, normalise: { commands: [{ id: 'test', command }] } }) as unknown as ApiConfig;

  it('applies the command to json and text bodies of every run and leaves the raw runs alone', async () => {
    const runs = [
      run('old', 'old', [
        ex('a', { json: { email: 'x@y.z', name: 'n' }, bodyText: '{"email":"x@y.z","name":"n"}' }),
        ex('b', { bodyText: 'plain' }),
        ex('c', { status: 204 }),
      ]),
      run('new', 'new', [ex('a', { json: { email: 'q@y.z', name: 'n' } })]),
    ];
    const before = JSON.stringify(runs);
    const r = await applyCommandNormalisers(cfgWith(adapter('drop-email', source(dropEmail))), runs);
    assert.equal(JSON.stringify(runs), before, 'the raw runs are not changed');
    assert.deepEqual(r.runs[0].exchanges[0].json, { name: 'n' });
    assert.deepEqual(r.runs[1].exchanges[0].json, { name: 'n' });
    assert.equal(r.runs[0].exchanges[1].bodyText, 'plain');
    assert.deepEqual(r.applied, [
      { id: 'test', command: r.applied[0].command, name: 'test-norm', version: '9', items: 3 },
    ]);
  });

  it('sends the side, request, status and options with every body, in batches of BATCH', async () => {
    const calls = path.join(tmp, 'calls.jsonl');
    const cmd = adapter(
      'spy',
      source(
        `items.map((it) => ({ value: it.value }))`,
        `import('node:fs').then((fs) => fs.appendFileSync(${JSON.stringify(calls)}, JSON.stringify({ n: items.length, first: items[0] }) + '\\n'));`,
      ),
    );
    const many = Array.from({ length: BATCH * 2 + 5 }, (_, i) => ex(`r${i}`, { json: { i } }));
    await applyCommandNormalisers(cfgWith(cmd), [run('new', 'new', many)]);
    await closePooledSessions();
    await new Promise((r) => setTimeout(r, 100));
    const seen = fs
      .readFileSync(calls, 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l));
    assert.deepEqual(
      seen.map((s) => s.n),
      [BATCH, BATCH, 5],
    );
    assert.deepEqual(seen[0].first, {
      kind: 'json',
      value: { i: 0 },
      side: 'old',
      request: 'r0',
      method: 'GET',
      path: '/x',
      status: 200,
    });
  });

  it('chains several commands in the order of the config', async () => {
    const add = (n: string) =>
      adapter(
        `add-${n}`,
        source(`items.map((it) => ({ value: it.kind === 'json' ? { ...it.value, ${n}: true } : it.value }))`),
      );
    const cfg = {
      root: tmp,
      normalise: {
        commands: [
          { id: 'one', command: add('one') },
          { id: 'two', command: add('two') },
        ],
      },
    } as unknown as ApiConfig;
    const r = await applyCommandNormalisers(cfg, [run('old', 'old', [ex('a', { json: { x: 1 } })])]);
    assert.deepEqual(r.runs[0].exchanges[0].json, { x: 1, one: true, two: true });
    assert.deepEqual(
      r.applied.map((a) => a.id),
      ['one', 'two'],
    );
  });

  it('a result with the wrong length, a text turned into a non-string, or an error names the normaliser', async () => {
    const runs = [run('old', 'old', [ex('a', { json: { x: 1 } }), ex('b', { bodyText: 'x' })])];
    await assert.rejects(
      applyCommandNormalisers(
        cfgWith(adapter('short', source('items.slice(1).map((it) => ({ value: it.value }))'))),
        runs,
      ),
      /normaliser "test".*sent 2 bodies and got 1 back/,
    );
    await assert.rejects(
      applyCommandNormalisers(cfgWith(adapter('notext', source('items.map(() => ({ value: 5 }))'))), runs),
      /text and came back as number/,
    );
    await assert.rejects(
      applyCommandNormalisers(cfgWith(adapter('noitems', source('items.map((it) => it.value)'))), runs),
      /invalid result/,
    );
    await assert.rejects(
      applyCommandNormalisers(cfgWith('rwa-no-such-normaliser-binary'), runs),
      /normaliser "test" \(`rwa-no-such-normaliser-binary`\)/,
    );
  });

  it('checkNormaliseResult accepts any JSON for a json body', () => {
    assert.deepEqual(
      checkNormaliseResult(
        [{ kind: 'json', value: {}, side: 'old', request: 'a', method: 'GET', path: '/', status: 200 }],
        { items: [{ value: null }] },
      ),
      [null],
    );
  });
});

describe('the conformance kit for normalisers', () => {
  const kit = (name: string, body: string) =>
    runAdapterConformance({ kind: 'normaliser', command: adapter(name, body), cwd: tmp, timeoutMs: 2000 });
  const failed = (r: Awaited<ReturnType<typeof kit>>) =>
    r.checks.filter((c) => c.status === 'fail').map((c) => c.id);
  const identity = 'items.map((it) => ({ value: it.value }))';

  it('passes a correct normaliser', async () => {
    const r = await kit('ident', source(identity));
    assert.deepEqual(failed(r), []);
    assert.equal(r.verdict, 'pass');
  });

  it('fails a normaliser that hides everything (must still differ)', async () => {
    const r = await kit(
      'hide-all',
      source(`items.map((it) => ({ value: it.kind === 'json' ? '<masked>' : '<masked>' }))`),
    );
    assert.deepEqual(failed(r), ['still-differs']);
  });

  it('fails one that is not idempotent', async () => {
    const r = await kit(
      'grow',
      source(`items.map((it) => ({ value: it.kind === 'text' ? it.value + '!' : it.value }))`),
    );
    assert.deepEqual(failed(r), ['idempotent']);
  });

  it('fails one that is not deterministic', async () => {
    const r = await kit(
      'random',
      source(`items.map((it) => ({ value: it.kind === 'text' ? it.value + Math.random() : it.value }))`),
    );
    assert.ok(failed(r).includes('deterministic'));
  });

  it('fails one that drops items or answers in the wrong shape', async () => {
    assert.ok(
      failed(await kit('drop', source('items.slice(1).map((it) => ({ value: it.value }))'))).includes(
        'answers-in-order',
      ),
    );
    assert.ok(
      failed(await kit('nonobj', source('items.map((it) => it.value)'))).includes('answers-in-order'),
    );
  });

  it('fails one that crashes on missing parameters instead of answering an error', async () => {
    const r = await kit(
      'crash',
      source(identity).replace(
        "else if (r.op === 'normalise') {",
        "else if (r.op === 'normalise') { if (!r.params?.items) process.exit(1);",
      ),
    );
    assert.ok(failed(r).includes('error-envelope'));
  });

  it("--source and --golden check the author's own cases (and a wrong golden fails)", async () => {
    const src = path.join(tmp, 'src.json');
    fs.writeFileSync(
      src,
      JSON.stringify([
        { kind: 'json', value: { a: 1, email: 'x' } },
        { kind: 'text', value: 'hi' },
      ]),
    );
    const cmd = adapter('drop-email-kit', source(dropEmail));
    const good = await runAdapterConformance({
      kind: 'normaliser',
      command: cmd,
      cwd: tmp,
      source: src,
      golden: [{ a: 1 }, 'hi'],
    });
    assert.deepEqual(failed(good), []);
    assert.equal(good.checks.find((c) => c.id === 'golden')?.status, 'pass');
    const wrong = await runAdapterConformance({
      kind: 'normaliser',
      command: cmd,
      cwd: tmp,
      source: src,
      golden: [{ a: 1, email: 'x' }, 'hi'],
    });
    assert.deepEqual(failed(wrong), ['golden']);
    const none = await kit('no-src', source(identity));
    assert.equal(none.checks.find((c) => c.id === 'golden')?.status, 'skip');
  });
});

describe('scaffold: rwa new normaliser', () => {
  it('writes an external normaliser that passes the kit out of the box', async () => {
    const r = scaffoldAdapter({ kind: 'normaliser', id: 'order-refs', root: tmp });
    assert.deepEqual(r.files.sort(), ['LICENSE', 'README.md', 'adapter.mjs', 'golden.json', 'sample.json']);
    const d = path.join(tmp, 'order-refs');
    const rep = await runAdapterConformance({
      kind: 'normaliser',
      command: `node ${path.join(d, 'adapter.mjs')}`,
      cwd: d,
      source: path.join(d, 'sample.json'),
      golden: JSON.parse(fs.readFileSync(path.join(d, 'golden.json'), 'utf8')),
    });
    assert.equal(rep.verdict, 'pass');
    assert.equal(rep.summary.skip, 0);
  });

  it('--builtin gives a TypeScript rule, its test and the registry line', () => {
    const r = renderAdapter({ kind: 'normaliser', id: 'order-refs', builtin: true });
    assert.deepEqual([...r.files.keys()].sort(), [
      'src/modes/api/normalisers/order-refs.ts',
      'test/api/normaliser-order-refs.test.ts',
    ]);
    assert.equal(r.registryFile, 'src/modes/api/normalisers/builtin.ts');
    assert.match(r.registryLine ?? '', /NORMALISERS\.register\(orderRefsNormaliser\)/);
    for (const v of r.files.values()) assert.doesNotMatch(v, /\{\{/);
  });
});

describe('a command normaliser inside a parity run', () => {
  let a: FixtureApp;
  let b: FixtureApp;
  let dir: string;
  before(async () => {
    dir = fs.mkdtempSync(path.join(tmp, 'run-'));
    a = await startFixtureApp({ variant: 'old' });
    b = await startFixtureApp({ variant: 'new', drift: { leakEmail: true } });
  });
  after(async () => {
    await a.close();
    await b.close();
  });
  const reset = 'curl -sf -X POST "$RWA_BASE_URL/__reset" >/dev/null';
  const config = (extra: Record<string, unknown>): ApiConfig =>
    parseApiConfig(
      {
        title: 'N',
        outDir: path.join(dir, 'out'),
        old: { name: 'old-app', baseUrl: a.url, reset },
        new: { name: 'new-app', baseUrl: b.url, reset },
        corpus: [
          {
            kind: 'requests',
            requests: [
              {
                id: 'auth/register',
                method: 'POST',
                path: '/api/users',
                json: { user: { username: 'u_{{uid}}', email: 'u_{{uid}}@x.com', password: 'pw' } },
              },
              { id: 'profile/get', method: 'GET', path: '/api/profiles/u_{{uid}}' },
            ],
          },
        ],
        probes: { enabled: false },
        matrix: { enabled: false },
        ...extra,
      },
      dir,
    );

  it('without the normaliser the leaked field is a finding; with it the difference is hidden, listed in the report, and the raw exchanges are kept', async () => {
    const plain = await runApiParity(config({}), { toolVersion: 'test', write: false });
    assert.ok(
      plain.findings.filter(counts).some((f) => f.step === 'profile/get' && f.category === 'field-added'),
    );

    const cfg = config({
      normalise: { commands: [{ id: 'drop-email', command: adapter('drop-email-run', source(dropEmail)) }] },
    });
    const out = await runApiParity(cfg, { toolVersion: 'test' });
    assert.ok(
      !out.findings.filter(counts).some((f) => f.step === 'profile/get' && f.category === 'field-added'),
    );
    const env = out.report.environment as { tools: Record<string, string>; note?: string };
    assert.match(
      env.tools['normaliser drop-email'],
      /test-norm 9 \(`node .*drop-email-run\.mjs`\), \d+ bodies/,
    );
    assert.match(env.note ?? '', /drop-email.*can hide real differences/);
    const raw = fs.readFileSync(path.join(dir, 'out/exchanges/new.jsonl'), 'utf8');
    assert.match(raw, /email/, 'the exchanges on disk keep the raw body');
  });
});
