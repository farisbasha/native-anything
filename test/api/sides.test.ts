import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { parseApiConfig } from '../../src/modes/api/config.js';
import { loadCorpus } from '../../src/modes/api/corpus/load.js';
import { counts } from '../../src/modes/api/findings.js';
import { runApiParity } from '../../src/modes/api/parity.js';
import { forSide, resolve } from '../../src/modes/api/replay/engine.js';
import { send } from '../../src/modes/api/replay/http.js';
import { loadVarsFile } from '../../src/modes/api/replay/vars-file.js';
import type { ApiConfig, CorpusRequest } from '../../src/modes/api/types.js';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-sides-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const base = (extra: Record<string, unknown> = {}, root = tmp) =>
  parseApiConfig(
    {
      old: { baseUrl: 'http://127.0.0.1:1' },
      new: { baseUrl: 'http://127.0.0.1:2' },
      corpus: [{ kind: 'requests', requests: [{ method: 'GET', path: '/' }] }],
      ...extra,
    },
    root,
  );

const req = (o: Partial<CorpusRequest> = {}): CorpusRequest => ({
  id: 'r/1',
  area: 'r',
  name: 'r',
  source: 'config',
  method: 'POST',
  path: '/shared',
  headers: { 'X-Shared': 'yes', Authorization: 'Token {{tok}}' },
  body: '{"a":"{{v}}"}',
  captures: [],
  ...o,
});

describe('per-side request override', () => {
  const vars = new Map([
    ['v', 'one'],
    ['tok', 'T'],
    ['act', 'abc123'],
  ]);

  it('is the shared request when a side has no override', () => {
    const r = req({ sides: { old: { path: '/old-only' } } });
    assert.equal(forSide(r, 'new'), r);
    const n = resolve(r, vars, base(), 'new');
    assert.equal(n.path, '/shared');
    assert.equal(n.body, '{"a":"one"}');
    assert.equal(resolve(r, vars, base(), 'old').path, '/old-only');
    assert.equal(resolve(r, vars, base()).path, '/shared');
  });

  it('given fields replace the shared ones for that side only, after variable substitution', () => {
    const r = req({
      sides: {
        old: {
          headers: { 'Next-Action': '{{act}}' },
          body: '["{{v}}"]',
          contentType: 'text/plain;charset=UTF-8',
        },
        new: { method: 'put', path: '/api/things/{{v}}', json: { thing: '{{v}}' } },
      },
    });
    const o = resolve(r, vars, base(), 'old');
    assert.deepEqual(o.headers, { 'Next-Action': 'abc123', 'Content-Type': 'text/plain;charset=UTF-8' });
    assert.equal(o.body, '["one"]');
    assert.equal(o.method, 'POST');
    const n = resolve(r, vars, base(), 'new');
    assert.equal(n.method, 'PUT');
    assert.equal(n.path, '/api/things/one');
    assert.equal(n.body, '{"thing":"one"}');
    assert.equal(n.headers['Content-Type'], 'application/json');
    assert.equal(n.headers['X-Shared'], 'yes', 'a side that gives no headers keeps the shared ones');
  });

  it('a side that gives only a path keeps the shared headers and body', () => {
    const n = resolve(req({ sides: { new: { path: '/p2' } } }), vars, base(), 'new');
    assert.equal(n.headers['X-Shared'], 'yes');
    assert.equal(n.headers.Authorization, 'Token T');
    assert.equal(n.body, '{"a":"one"}');
  });

  it('sends an absolute URL in path as written, on any host', async () => {
    const srv = http.createServer((q, s) => s.end(`${q.method} ${q.url} ${q.headers.host}`));
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r));
    const port = (srv.address() as AddressInfo).port;
    try {
      const r = resolve(
        req({ method: 'GET', body: undefined, sides: { new: { path: `http://127.0.0.1:${port}/abs?x=1` } } }),
        vars,
        base(),
        'new',
      );
      assert.equal(r.path, `http://127.0.0.1:${port}/abs?x=1`);
      const res = await send('http://127.0.0.1:9', r, 5000);
      assert.equal(res.bodyText, `GET /abs?x=1 127.0.0.1:${port}`);
    } finally {
      srv.close();
    }
  });

  it('requests with sides or a form get no generated probes; plain ones still do', () => {
    const cfg = base({
      corpus: [
        {
          kind: 'requests',
          requests: [
            { id: 'plain', method: 'POST', path: '/plain', json: { a: '1' } },
            {
              id: 'split',
              method: 'POST',
              path: '/split',
              json: { a: '1' },
              sides: { new: { path: '/s2' } },
            },
            { id: 'upload', method: 'POST', path: '/up', form: { fields: { a: '1' } } },
          ],
        },
      ],
    });
    const c = loadCorpus(cfg);
    const of = new Set(c.probes.map((p) => p.probe?.of));
    assert.ok(of.has('config/plain') === false && c.probes.some((p) => p.probe?.of === 'plain'));
    assert.ok(!of.has('split') && !of.has('upload'));
  });
});

describe('chain.varsFile', () => {
  it('is read at run start, below chain.vars', () => {
    fs.writeFileSync(
      path.join(tmp, 'vars.json'),
      JSON.stringify({ act_upload: '7f3a', n: 5, ok: true, both: 'file' }),
    );
    const cfg = base({ chain: { varsFile: 'vars.json', vars: { both: 'config' } } });
    assert.equal(cfg.chain.varsFile, 'vars.json');
    const v = loadVarsFile(cfg);
    assert.deepEqual(v, { act_upload: '7f3a', n: '5', ok: 'true', both: 'file' });
  });

  it('a missing file is a clear error that names the rig contract', () => {
    assert.throws(
      () => loadVarsFile(base({ chain: { varsFile: 'nope.json' } })),
      /chain\.varsFile .*nope\.json does not exist.*rig/s,
    );
  });

  it('rejects a file that is not an object of scalars', () => {
    fs.writeFileSync(path.join(tmp, 'arr.json'), '[1]');
    fs.writeFileSync(path.join(tmp, 'nest.json'), '{"a":{"b":1}}');
    fs.writeFileSync(path.join(tmp, 'bad.json'), '{');
    assert.throws(() => loadVarsFile(base({ chain: { varsFile: 'arr.json' } })), /JSON object/);
    assert.throws(() => loadVarsFile(base({ chain: { varsFile: 'nest.json' } })), /"a" must be a string/);
    assert.throws(() => loadVarsFile(base({ chain: { varsFile: 'bad.json' } })), /not valid JSON/);
  });
});

/** OLD answers like a Next.js server action (POST to the page, Next-Action header, Flight rows); NEW like an explicit JSON route. */
describe('server action on OLD against an explicit multipart route on NEW (real prove api path)', () => {
  const ACTION = 'a1b2c3d4e5';
  let oldSrv: http.Server;
  let newSrv: http.Server;
  let oldSeen: { headers: http.IncomingHttpHeaders; fields: Record<string, string> }[] = [];
  let newSeen: { headers: http.IncomingHttpHeaders; fields: Record<string, string> }[] = [];
  let drift = false;
  const url = (s: http.Server) => `http://127.0.0.1:${(s.address() as AddressInfo).port}`;

  /** Reads a multipart request the way a framework does and describes what it contains. */
  const readUpload = async (q: http.IncomingMessage) => {
    const chunks: Buffer[] = [];
    for await (const c of q) chunks.push(c as Buffer);
    const fd = await new Response(Buffer.concat(chunks), {
      headers: { 'content-type': String(q.headers['content-type']) },
    }).formData();
    const fields: Record<string, string> = {};
    const files: { name: string; size: number; sha: string }[] = [];
    for (const [k, v] of fd.entries()) {
      if (typeof v === 'string') fields[k] = v;
      else {
        const buf = Buffer.from(await v.arrayBuffer());
        files.push({ name: v.name, size: buf.length, sha: createHash('sha256').update(buf).digest('hex') });
      }
    }
    return { fields, files };
  };
  const result = (title: string, files: { name: string; size: number; sha: string }[]) => ({
    success: true,
    title,
    files: files.map((f) => ({
      ...f,
      id: `f_${Math.random().toString(36).slice(2, 8)}`,
      createdAt: new Date().toISOString(),
    })),
  });

  before(async () => {
    oldSrv = http.createServer(async (q, s) => {
      if (q.method === 'POST' && q.url === '/uploads') {
        if (q.headers['next-action'] !== ACTION) {
          s.writeHead(404, { 'content-type': 'text/plain' }).end('action not found');
          return;
        }
        const { fields, files } = await readUpload(q);
        oldSeen.push({ headers: q.headers, fields });
        const r = result(fields['1_title'] ?? '', files);
        s.writeHead(200, { 'content-type': 'text/x-component', 'x-action-revalidated': '[[],0,0]' });
        s.end(
          `0:{"a":"$@1","f":"","b":"build"}\n2:I["(app)/./x.js",[],"default"]\n1:${JSON.stringify({ ...r, files: r.files.map((f) => ({ ...f, createdAt: `$D${f.createdAt}` })) })}\n`,
        );
        return;
      }
      s.writeHead(404, { 'content-type': 'text/plain' }).end('not found');
    });
    newSrv = http.createServer(async (q, s) => {
      if (q.method === 'POST' && q.url === '/api/files') {
        const { fields, files } = await readUpload(q);
        newSeen.push({ headers: q.headers, fields });
        const r = result(fields.title ?? '', files);
        if (drift) r.files[0].size += 1;
        s.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(r));
        return;
      }
      s.writeHead(404, { 'content-type': 'text/plain' }).end('not found');
    });
    await Promise.all([oldSrv, newSrv].map((x) => new Promise<void>((r) => x.listen(0, '127.0.0.1', r))));
  });
  after(() => {
    oldSrv.close();
    newSrv.close();
  });

  const config = (): ApiConfig => {
    fs.writeFileSync(path.join(tmp, 'rig-vars.json'), JSON.stringify({ act_upload: ACTION }));
    const bin = Buffer.from([0, 1, 2, 255, 13, 10, 128]).toString('base64');
    return parseApiConfig(
      {
        title: 'server action to route',
        outDir: path.join(tmp, 'out'),
        old: { name: 'next', baseUrl: url(oldSrv) },
        new: { name: 'express', baseUrl: url(newSrv) },
        chain: { varsFile: 'rig-vars.json' },
        normalise: { body: { flight: true } },
        corpus: [
          {
            kind: 'requests',
            requests: [
              {
                id: 'files/upload',
                method: 'POST',
                path: '/uploads',
                sides: {
                  old: {
                    headers: { 'Next-Action': '{{act_upload}}', Accept: 'text/x-component' },
                    form: {
                      fields: { '1_title': 'Report {{uid}}' },
                      files: [
                        {
                          field: '1_file',
                          filename: 'a.txt',
                          contentType: 'text/plain',
                          text: 'hello {{uid}}\nsecond line',
                        },
                        { field: '1_bin', filename: 'b.bin', base64: bin },
                      ],
                    },
                  },
                  new: {
                    path: `${url(newSrv)}/api/files`,
                    headers: { Accept: 'application/json' },
                    form: {
                      fields: { title: 'Report {{uid}}' },
                      files: [
                        {
                          field: 'file',
                          filename: 'a.txt',
                          contentType: 'text/plain',
                          text: 'hello {{uid}}\nsecond line',
                        },
                        { field: 'bin', filename: 'b.bin', base64: bin },
                      ],
                    },
                  },
                },
              },
            ],
          },
        ],
        matrix: { enabled: true, methods: ['POST'] },
        probes: { maxPerRequest: 4 },
      },
      tmp,
    );
  };
  const prove = async () => {
    oldSeen = [];
    newSeen = [];
    return runApiParity(config(), { toolVersion: 'test', write: false });
  };

  it('proves a match: same upload bytes, Flight result equals the JSON result', async () => {
    drift = false;
    const out = await prove();
    const counted = out.findings.filter(counts);
    assert.deepEqual(
      counted.map((f) => f.summary),
      [],
    );
    assert.ok(oldSeen.length > 0 && newSeen.length > 0);
    assert.equal(oldSeen[0].fields['1_title'], 'Report r1');
    assert.equal(newSeen[0].fields.title, 'Report r1');
    assert.match(String(oldSeen[0].headers['content-type']), /^multipart\/form-data; boundary=----rwa-/);
    // what was really sent per side is recorded in the exchanges
    const o = out.runs.find((r) => r.label === 'old')?.exchanges.find((e) => e.id === 'files/upload');
    const n = out.runs.find((r) => r.label === 'new')?.exchanges.find((e) => e.id === 'files/upload');
    assert.equal(o?.path, '/uploads');
    assert.ok(n?.path.endsWith('/api/files'));
    assert.equal(o?.reqHeaders['Next-Action'], ACTION);
    assert.ok(o?.reqBody?.includes('<7 bytes binary>'));
    assert.equal(o?.status, 200);
    assert.equal(o?.headers['content-type'], 'text/x-component');
  });

  it('reports a changed field of the new side, with both requests in the repro', async () => {
    drift = true;
    const out = await prove();
    const counted = out.findings.filter(counts);
    assert.equal(counted.length, 1, JSON.stringify(counted.map((f) => f.summary)));
    const f = counted[0];
    assert.equal(f.step, 'files/upload');
    assert.match(JSON.stringify(f.evidence), /size/);
    assert.equal(f.repro?.method, 'POST');
    assert.ok(f.repro?.path.endsWith('/api/files'), `repro shows NEW's route, got ${f.repro?.path}`);
    assert.equal(f.repro?.old?.path, '/uploads');
    assert.equal(f.repro?.old?.headers?.['Next-Action'], ACTION);
    assert.match(f.summary, /POST \/uploads/);
  });

  it('without the flight switch the formats differ (so the switch is what makes them comparable)', async () => {
    drift = false;
    const cfg = config();
    cfg.normalise.body.extra = { flight: false };
    const out = await runApiParity(cfg, { toolVersion: 'test', write: false });
    assert.ok(out.findings.filter(counts).some((f) => f.category === 'content-type'));
  });
});
