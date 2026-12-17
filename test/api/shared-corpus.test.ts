import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { runAdapterConformance } from '../../src/core/adapters/conformance.js';
import { parseApiConfig } from '../../src/modes/api/config.js';
import { loadCorpus } from '../../src/modes/api/corpus/load.js';
import type { CorpusRequest } from '../../src/modes/api/types.js';

// Proofs of the same original share its hand-written requests through examples/adapters/config-requests (a command
// importer that reads another proof's config). This keeps every importing proof on exactly the requests the source
// config replays: same ids, same order, same bodies.
const repo = path.resolve(import.meta.dirname, '../../..');
const examples = path.join(repo, 'examples');
const adapter = path.join(examples, 'adapters/config-requests');
const importerCommand = `node ${path.join(adapter, 'adapter.mjs')}`;

type Source = { kind: string; command?: string; source?: string };
const usesImporter = (s: Source) =>
  s.kind === 'command' && (s.command ?? '').includes('config-requests/adapter.mjs');

/** Every proof config that imports the requests of another config, with the config it imports from. */
function importingConfigs(): { dir: string; file: string; from: string }[] {
  const out: { dir: string; file: string; from: string }[] = [];
  for (const d of fs.readdirSync(examples)) {
    const proofFile = path.join(examples, d, 'proof.json');
    if (!fs.existsSync(proofFile)) continue;
    const proof = JSON.parse(fs.readFileSync(proofFile, 'utf8'));
    const cfg = JSON.parse(fs.readFileSync(path.join(examples, d, proof.config), 'utf8'));
    for (const s of cfg.corpus as Source[])
      if (usesImporter(s))
        out.push({ dir: d, file: proof.config, from: path.resolve(examples, d, s.source ?? '') });
  }
  return out;
}

// Only the corpus is compared: the two sides are placeholders, so no rig variable is needed.
const sides = {
  title: 'shared corpus',
  old: { name: 'old', baseUrl: 'http://127.0.0.1:1', reset: 'true' },
  new: { name: 'new', baseUrl: 'http://127.0.0.1:2' },
};

const strip = (r: CorpusRequest) => {
  const { source: _s, ...rest } = r;
  return rest;
};

describe('shared request corpora (config-requests importer)', () => {
  it('passes the importer conformance kit, and the importer refuses form and per-side requests', async () => {
    const report = await runAdapterConformance({
      kind: 'importer',
      command: importerCommand,
      cwd: adapter,
      source: path.join(adapter, 'sample.api.json'),
      golden: JSON.parse(fs.readFileSync(path.join(adapter, 'golden.json'), 'utf8')),
    });
    assert.equal(report.verdict, 'pass');
    const refused = path.join(os.tmpdir(), `rwa-config-requests-${process.pid}.api.json`);
    fs.writeFileSync(
      refused,
      JSON.stringify({
        corpus: [{ kind: 'requests', requests: [{ method: 'POST', path: '/x', form: { a: 'b' } }] }],
      }),
    );
    try {
      const cfg = parseApiConfig(
        { ...sides, corpus: [{ kind: 'command', command: importerCommand, source: refused }] },
        os.tmpdir(),
      );
      assert.throws(() => loadCorpus(cfg), /"form" cannot be imported/);
    } finally {
      fs.rmSync(refused, { force: true });
    }
  });

  it('options.pathPrefix puts a prefix before every imported path, and refuses a malformed one', () => {
    const edges = path.join(examples, 'corpora/realworld-edges.api.json');
    const load = (options?: Record<string, unknown>) =>
      loadCorpus(
        parseApiConfig(
          {
            ...sides,
            corpus: [
              { kind: 'command', command: importerCommand, source: edges, ...(options ? { options } : {}) },
            ],
          },
          os.tmpdir(),
        ),
      ).main;
    const plain = load();
    const pref = load({ pathPrefix: '/api' });
    assert.ok(plain.length > 0);
    assert.deepEqual(
      pref.map((r) => r.path),
      plain.map((r) => `/api${r.path}`),
    );
    assert.throws(() => load({ pathPrefix: 'api/' }), /pathPrefix/);
  });

  it('the shared RealWorld edge corpus covers what issue 468 asked for', () => {
    const edges = JSON.parse(
      fs.readFileSync(path.join(examples, 'corpora/realworld-edges.api.json'), 'utf8'),
    );
    const rs = edges.corpus[0].requests as {
      id: string;
      method: string;
      path: string;
      json?: { user?: { email?: string; password?: string } };
    }[];
    const logins = rs.filter((r) => r.path === '/users/login').map((r) => r.json?.user ?? {});
    assert.ok(
      logins.some((u) => /[A-Z]/.test(u.email ?? '') && /[a-z]/.test(u.email ?? '')),
      'mixed-case email',
    );
    assert.ok(
      logins.some((u) => /[A-Z]/.test(u.password ?? '') && /[a-z]/.test(u.password ?? '')),
      'mixed-case password',
    );
    assert.ok(
      rs.filter((r) => r.method === 'POST' && r.path === '/articles').length >= 2,
      'two or more articles',
    );
    assert.ok(
      rs.some((r) => r.path === '/articles/feed'),
      'a feed',
    );
    assert.ok(
      rs.some((r) => r.path === '/articles?tag=ord{{uid}}') &&
        rs.some((r) => r.path === '/articles?tag=ord{{uid}}x'),
      'prefix tags',
    );
    const fav = rs.findIndex((r) => r.method === 'POST' && r.path.endsWith('/favorite'));
    const unfav = rs.findIndex((r) => r.method === 'DELETE' && r.path.endsWith('/favorite'));
    assert.ok(fav >= 0 && unfav > fav, 'unfavourite after a favourite');
    const all = rs as { method: string; path: string; contentType?: string }[];
    assert.ok(
      all.some((r) => r.method === 'DELETE' && r.path === '/tags'),
      'a 405 request',
    );
    assert.ok(
      all.some((r) => r.contentType === 'text/plain'),
      'a 415 request',
    );
  });

  for (const u of importingConfigs()) {
    it(`${u.dir}: replays exactly the requests of ${path.relative(examples, u.from)}`, () => {
      const source = JSON.parse(fs.readFileSync(u.from, 'utf8'));
      const inline = parseApiConfig(
        { ...sides, corpus: source.corpus.filter((s: Source) => s.kind === 'requests') },
        path.dirname(u.from),
      );
      const imported = parseApiConfig(
        { ...sides, corpus: [{ kind: 'command', command: importerCommand, source: u.from }] },
        path.dirname(u.from),
      );
      const a = loadCorpus(inline).main.map(strip);
      const b = loadCorpus(imported).main.map(strip);
      assert.ok(a.length > 0);
      assert.deepEqual(b, a);
    });
  }
});
