import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { initAuto } from '../../src/agents/auto.js';
import { discoveryCorpus } from '../../src/core/discover/report.js';
import { type DiscoveryStack, validateDiscovery } from '../../src/core/discover/validate.js';
import { loadApiConfig } from '../../src/modes/api/config.js';

const repo = path.resolve(import.meta.dirname, '../../..');
const shop = path.join(repo, 'test/fixtures/discover/shop');
const DISC = '.rewrite-anything/discovery.json';
const read = () => JSON.parse(fs.readFileSync(path.join(shop, DISC), 'utf8'));
const errors = (doc: unknown) =>
  validateDiscovery(doc, shop)
    .filter((i) => i.severity === 'error')
    .map((i) => `${i.code} ${i.pointer}: ${i.message}`);

describe('discovery@0: the committed example is valid', () => {
  it('no issue at all', () => assert.deepEqual(validateDiscovery(read(), shop), []));
});

describe('discovery@0: quotes are copied from the cited file, at the cited line', () => {
  const all = (doc: unknown) =>
    validateDiscovery(doc, shop).map((i) => `${i.severity} ${i.code} ${i.pointer}`);

  it('a quote on the cited line is fine, the quote may span lines and whitespace may differ', () => {
    const d = read();
    assert.ok(d.stacks[0].run.evidence.line >= 1);
    assert.deepEqual(all(d), []);
  });

  it('a real quote at the wrong line is an error that names the right line', () => {
    const d = read();
    const right = d.stacks[0].run.evidence.line;
    d.stacks[0].run.evidence.line = right + 40;
    const i = validateDiscovery(d, shop).find((x) => x.code === 'quote-wrong-line');
    assert.ok(i, 'quote-wrong-line expected');
    assert.equal(i.severity, 'error');
    assert.equal(i.pointer, '/stacks/0/run/evidence/line');
    assert.match(i.message, new RegExp(`it is on line ${right}`));
    assert.match(i.fix, new RegExp(`"line" to ${right}`));
  });

  it('a route quote is checked at its line too', () => {
    const d = read();
    d.stacks[0].surface.routes[0].line += 30;
    assert.ok(all(d).includes('error quote-wrong-line /stacks/0/surface/routes/0/line'));
  });

  it('a quote with no line is a warning (not blocking) that says which line to add', () => {
    const d = read();
    delete d.stacks[0].run.evidence.line;
    const issues = validateDiscovery(d, shop);
    const w = issues.find((x) => x.code === 'quote-no-line');
    assert.ok(w);
    assert.equal(w.severity, 'warning');
    assert.match(w.fix, /"line": \d+/);
    assert.equal(issues.filter((x) => x.severity === 'error').length, 0);
  });

  it('an invented quote is quote-not-found and gets no line complaint on top', () => {
    const d = read();
    d.stacks[0].run.evidence.quote = '"start": "nodemon"';
    const codes = all(d);
    assert.ok(codes.includes('error quote-not-found /stacks/0/run/evidence/quote'));
    assert.ok(!codes.some((c) => c.includes('quote-wrong-line') || c.includes('quote-no-line')));
  });

  it('a quote that exists in another file but not the cited one is still invented', () => {
    const d = read();
    d.stacks[0].run.evidence.file = 'package.json';
    d.stacks[0].run.evidence.quote = "app.get('/healthz'";
    assert.ok(all(d).includes('error quote-not-found /stacks/0/run/evidence/quote'));
  });

  it('line must be a positive integer (schema)', () => {
    const d = read();
    d.stacks[0].run.evidence.line = 0;
    assert.ok(all(d).some((c) => c.startsWith('error schema')));
  });
});

describe('discovery@0: issues an agent can fix (code, pointer, fix)', () => {
  const cases: [string, (d: Record<string, any>) => void, string, string][] = [
    ['wrong schema id', (d) => (d.schema = 'discovery'), 'schema', '/schema'],
    ['typo in a field', (d) => (d.stacks[0].runn = {}), 'schema', '/stacks/0'],
    ['status missing', (d) => delete d.stacks[0].status, 'schema', '/stacks/0'],
    [
      'invented quote (G1)',
      (d) => (d.stacks[0].run.evidence.quote = '"start": "nodemon"'),
      'quote-not-found',
      '/stacks/0/run/evidence/quote',
    ],
    [
      'route quote not in its file',
      (d) => (d.stacks[0].surface.routes[0].quote = "app.get('/healthz'"),
      'quote-not-found',
      '/stacks/0/surface/routes/0/quote',
    ],
    [
      'missing file',
      (d) => (d.stacks[0].auth.evidence.file = 'src/middleware/auth.js'),
      'file-not-found',
      '/stacks/0/auth/evidence/file',
    ],
    [
      'absolute path',
      (d) => (d.stacks[0].evidence[0].file = '/etc/hosts'),
      'path-escapes',
      '/stacks/0/evidence/0/file',
    ],
    [
      'escaping path',
      (d) => (d.stacks[0].surface.files[0] = '../../package.json'),
      'path-escapes',
      '/stacks/0/surface/files/0',
    ],
    ['folder that does not exist', (d) => (d.stacks[0].dir = 'apps/api'), 'file-not-found', '/stacks/0/dir'],
    [
      'express :param syntax',
      (d) => (d.stacks[0].surface.routes[3].path = '/api/products/:id'),
      'param-syntax',
      '/stacks/0/surface/routes/3/path',
    ],
    [
      'param without a sample',
      (d) => (d.stacks[0].surface.routes[3].params = []),
      'param-no-sample',
      '/stacks/0/surface/routes/3/params',
    ],
    [
      'duplicate route',
      (d) => d.stacks[0].surface.routes.push({ ...d.stacks[0].surface.routes[0] }),
      'duplicate-route',
      '/stacks/0/surface/routes/5',
    ],
    [
      'duplicate stack',
      (d) => d.stacks.push(structuredClone(d.stacks[0])),
      'duplicate-stack',
      '/stacks/1/dir',
    ],
    [
      'undefined variable',
      (d) => (d.stacks[0].auth.login.body.password = '{{pass}}'),
      'var-undefined',
      '/stacks/0/auth/login/body/password',
    ],
    [
      'env value instead of name',
      (d) => (d.stacks[0].database.urlEnv = 'postgres://u:p@h/db'),
      'schema',
      '/stacks/0/database/urlEnv',
    ],
  ];
  for (const [name, fn, code, pointer] of cases)
    it(name, () => {
      const d = read();
      fn(d);
      const got = validateDiscovery(d, shop);
      const hit = got.find((i) => i.code === code && i.pointer === pointer);
      assert.ok(
        hit,
        `expected ${code} at ${pointer}, got:\n${got.map((i) => `${i.code} ${i.pointer}`).join('\n')}`,
      );
      assert.equal(hit.severity, 'error');
      assert.ok(hit.fix.length > 5);
    });

  it('a credential anywhere is refused, with the pointer', () => {
    const d = read();
    d.stacks[0].notes = ['token sk_live_abcdefghijklmnop'];
    const hit = validateDiscovery(d, shop).find((i) => i.code === 'secret-value');
    assert.equal(hit?.pointer, '/stacks/0/notes/0');
  });

  it('warns (does not block) on a backend it cannot start or reset', () => {
    const d = read();
    delete d.stacks[0].run;
    delete d.stacks[0].seed;
    assert.deepEqual(errors(d), []);
    const w = validateDiscovery(d, shop).map((i) => `${i.severity} ${i.code}`);
    assert.deepEqual(w.sort(), ['warning no-reset', 'warning no-run']);
  });
});

describe('discovery@0: the request corpus', () => {
  it('signs in first, reads before writes, samples in vars, bearer on auth routes', () => {
    const c = discoveryCorpus(read().stacks[0] as DiscoveryStack);
    assert.deepEqual(
      c.requests.map((q) => `${q.method} ${q.path}`),
      [
        'POST /auth/login',
        'GET /api/products',
        'GET /api/products/{{id}}',
        'GET /health',
        'POST /api/products',
      ],
    );
    assert.deepEqual(c.requests[0].captures, [{ var: 'token', from: 'body.token' }]);
    assert.deepEqual(c.requests[4].headers, { Authorization: 'Bearer {{token}}' });
    assert.deepEqual(c.requests[4].json, { name: 'RWA sample {{runId}}' });
    assert.deepEqual(c.vars, { email: 'demo@example.com', password: 'demo-password', id: '1' });
    assert.deepEqual(c.skipped, []);
  });

  it('two routes with the same param name and different samples get two variables', () => {
    const s = read().stacks[0];
    s.surface.routes.push({
      method: 'GET',
      path: '/api/orders/{id}',
      file: 'src/server.js',
      quote: "app.get('/health'",
      params: [{ name: 'id', in: 'path', sample: 'o-7' }],
    });
    const c = discoveryCorpus(s);
    const varOf = (prefix: string) =>
      /\{\{(\w+)\}\}/.exec(c.requests.find((q) => q.path.startsWith(prefix))?.path ?? '')?.[1] ?? '';
    assert.equal(c.vars[varOf('/api/orders/')], 'o-7');
    assert.equal(c.vars[varOf('/api/products/')], '1');
    assert.notEqual(varOf('/api/orders/'), varOf('/api/products/'));
  });
});

describe('init --auto --from-discovery', () => {
  const copy = () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-from-discovery-'));
    fs.cpSync(shop, tmp, { recursive: true });
    return tmp;
  };

  it('writes an api config that loads as written, with the real routes as the corpus', () => {
    const root = copy();
    const r = initAuto({ root, fromDiscovery: path.join(root, DISC), to: 'fastify', agent: 'codex' });
    assert.equal(r.mode, 'api');
    const cfg = JSON.parse(fs.readFileSync(path.join(root, 'rewrite-anything.config.json'), 'utf8'));
    assert.equal(cfg.api.old.ready.path, '/health');
    assert.equal(cfg.api.new.ready.path, '/health');
    assert.equal(cfg.api.old.reset, 'npm run seed');
    assert.equal(cfg.api.old.baseUrl, 'http://127.0.0.1:3000');
    assert.equal(cfg.api.corpus[0].requests.length, 5);
    assert.equal(cfg.api.chain.vars.id, '1');
    const api = loadApiConfig(path.join(root, 'rewrite-anything.config.json'));
    assert.equal(api.chain.vars.password, 'demo-password');
    const hints = r.hints.join('\n');
    assert.match(hints, /DATABASE_URL, JWT_SECRET/);
    assert.match(hints, /signs in first with POST \/auth\/login/);
    assert.match(hints, /Which seed rows do the tests rely on\?/);
    assert.equal(r.report.detectors.external[0], 'agent');
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('refuses an invalid discovery and says what to fix', () => {
    const root = copy();
    const d = JSON.parse(fs.readFileSync(path.join(root, DISC), 'utf8'));
    d.stacks[0].run.evidence.quote = 'nodemon server.js';
    fs.writeFileSync(path.join(root, DISC), JSON.stringify(d));
    assert.throws(
      () => initAuto({ root, fromDiscovery: path.join(root, DISC), dryRun: true }),
      /\[quote-not-found\][\s\S]*--from-discovery again/,
    );
    fs.rmSync(root, { recursive: true, force: true });
  });
});
