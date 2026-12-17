import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { validateParityReport } from '../src/core/schema/validate.js';
import { webCommand } from '../src/modes/app/web-cli.js';
import { buildWebParityReport } from '../src/modes/app/web-report.js';

const repo = path.resolve(import.meta.dirname, '../..');
const flow = {
  start: '/#/',
  states: [
    { name: 'home', note: 'global feed' },
    { name: 'article', start: '/#/article/x' },
  ],
};
const pixel = (diffPx: number, verdict = 'pass') => ({
  verdict,
  reasons: verdict === 'pass' ? [] : [`${diffPx} px differ, more than the budget of 0 px`],
  pixel: {
    width: 10,
    height: 10,
    rawMatch: 100,
    inkMatch: 100,
    diffPx,
    largestClusterPx: 0,
    surfaceClusterPx: 0,
  },
});
const structural = (verdict = 'pass') => ({
  verdict,
  coverage: 1,
  counts: { ref: 4, cand: 4, matched: 4, missing: 0, extra: 0 },
  worst: { position: 0 },
  findings: verdict === 'pass' ? [] : [{ kind: 'text', message: 'text differs', hint: 'fix it' }],
});

function out(opts: { articlePixel?: string; articleStruct?: string; noise?: boolean; budget?: object } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-webreport-'));
  const d = path.join(dir, 'desktop-1280');
  fs.mkdirSync(d);
  const w = (f: string, o: unknown) => fs.writeFileSync(path.join(d, f), JSON.stringify(o));
  w('structural.json', {
    schema: 'rwa.structural-report.v0',
    tolerances: { position: 8, color: 14 },
    noise: { runs: 2 },
    states: { home: structural(), article: structural(opts.articleStruct) },
  });
  w('pixel.json', {
    schema: 'rwa.web-pixel-report.v0',
    device: 'desktop-1280',
    budget: opts.budget ?? { maxDiffPx: 0, source: 'noise-floor', noisePairs: 2, noiseWorstPx: 0 },
    states: { home: pixel(0), article: pixel(opts.articlePixel ? 4 : 0, opts.articlePixel) },
  });
  if (opts.noise !== false)
    w('pixel-noise-vue.json', {
      schema: 'rwa.web-pixel-report.v0',
      device: 'desktop-1280',
      states: { home: pixel(0), article: pixel(0) },
    });
  return dir;
}
const build = (dir: string) =>
  buildWebParityReport({
    outDir: dir,
    flow,
    title: 'Vue to React',
    from: { framework: 'vue' },
    to: { framework: 'react' },
    toolVersion: '0.0.0',
    tools: { chrome: 'Chrome 140' },
    now: new Date('2026-12-16T00:00:00Z'),
  });

interface Rep {
  mode: string;
  corpus: { kind: string; count: number };
  results: { id: string; status: string; reasons: string[] }[];
  summary: { verdict: string; fail: number };
  noiseFloor: { status: string };
  comparator: { thresholds: Record<string, unknown> };
  comparators: { id: string }[];
  environment: { tools: Record<string, string> };
  waivers: { id: string }[];
}

describe('web parity report', () => {
  it('folds both comparators into a valid parity report v0 with one result per state and viewport', () => {
    const r = build(out()) as unknown as Rep;
    assert.deepEqual(validateParityReport(r as never), []);
    assert.equal(r.mode, 'app');
    assert.equal(r.corpus.kind, 'states');
    assert.deepEqual(
      r.results.map((x) => x.id),
      ['article@desktop-1280', 'home@desktop-1280'],
    );
    assert.equal(r.summary.verdict, 'pass');
    assert.equal(r.noiseFloor.status, 'measured');
    assert.equal(r.comparator.thresholds.pixelBudgetPx, 0);
    assert.deepEqual(
      r.comparators.map((c) => c.id),
      ['replica-pixel', 'structure'],
    );
    assert.equal(r.environment.tools.chrome, 'Chrome 140');
  });

  it('a state passes only when both comparators pass it', () => {
    const px = build(out({ articlePixel: 'fail' })) as unknown as Rep;
    assert.equal(px.summary.verdict, 'fail');
    assert.equal(px.summary.fail, 1);
    assert.match(px.results[0].reasons[0], /^replica: 4 px differ/);
    const st = build(out({ articleStruct: 'fail' })) as unknown as Rep;
    assert.equal(st.summary.verdict, 'fail');
    assert.match(st.results[0].reasons[0], /^structure, text: text differs/);
  });

  it('folds the console and the without-JavaScript results in, and refuses a promised result that is missing', () => {
    const dir = out();
    const args = {
      outDir: dir,
      flow,
      title: 't',
      from: { framework: 'react-vite' },
      to: { framework: 'nextjs' },
      toolVersion: '0.0.0',
      require: ['console', 'no-js'] as ('console' | 'no-js')[],
    };
    assert.throws(() => buildWebParityReport(args), /console\.json is missing/);
    const d = path.join(dir, 'desktop-1280');
    const ok = { verdict: 'pass', reasons: [], shared: 0 };
    fs.writeFileSync(
      path.join(d, 'console.json'),
      JSON.stringify({
        states: { home: ok, article: { ...ok, verdict: 'fail', reasons: ['hydration error: #418'] } },
      }),
    );
    assert.throws(() => buildWebParityReport(args), /no-js\.json is missing/);
    fs.writeFileSync(path.join(d, 'no-js.json'), JSON.stringify({ states: { home: structural('fail') } }));
    const r = buildWebParityReport(args) as unknown as Rep & {
      boundary: { covers: string[]; excludes: string[] };
    };
    assert.deepEqual(validateParityReport(r as never), []);
    assert.equal(r.summary.fail, 2);
    assert.deepEqual(r.results[0].reasons, ['console, hydration error: #418']);
    assert.match(r.results[1].reasons[0], /^without JavaScript, text:/);
    assert.deepEqual(
      r.comparators.map((c) => c.id),
      ['replica-pixel', 'structure', 'console', 'without-javascript'],
    );
    assert.ok(
      r.boundary.covers.some((c) => c.startsWith('Server HTML: ') && c.includes('1 of 2 states (home)')),
    );
    assert.ok(r.boundary.excludes.some((c) => c.includes('other states (article)')));
  });

  it('says the noise floor was not measured when no pair of the original was recorded', () => {
    const r = build(out({ noise: false })) as unknown as Rep;
    assert.equal(r.noiseFloor.status, 'not-measured');
    assert.deepEqual(validateParityReport(r as never), []);
  });

  it('lists a justified override budget as a waiver', () => {
    const r = build(
      out({
        budget: {
          maxDiffPx: 5,
          source: 'override',
          justification: 'The original has a canvas clock that repaints eight pixels on every capture.',
        },
      }),
    ) as unknown as Rep;
    assert.equal(r.waivers[0].id, 'web-pixel-budget');
    assert.equal(r.comparator.thresholds.pixelBudgetSource, 'override');
  });

  it('a state the flow lists but no comparator produced fails the report', () => {
    const dir = out();
    const d = path.join(dir, 'desktop-1280');
    for (const f of ['structural.json', 'pixel.json']) {
      const j = JSON.parse(fs.readFileSync(path.join(d, f), 'utf8'));
      delete j.states.article;
      fs.writeFileSync(path.join(d, f), JSON.stringify(j));
    }
    const r = build(dir) as unknown as Rep;
    assert.equal(r.summary.verdict, 'fail');
    assert.match(
      r.results.find((x) => x.id === 'article@desktop-1280')?.reasons[0] ?? '',
      /neither comparator produced/,
    );
  });

  it('refuses a viewport that lacks one of the two comparators', () => {
    const dir = out();
    fs.rmSync(path.join(dir, 'desktop-1280', 'pixel.json'));
    assert.throws(() => build(dir), /pixel.json is missing/);
  });

  it('the committed vue-to-react proof folds into a valid report', () => {
    const results = path.join(repo, 'packs/vue-to-react/proof/results');
    const r = buildWebParityReport({
      outDir: results,
      flow: JSON.parse(
        fs.readFileSync(path.join(repo, 'packs/vue-to-react/examples/conduit/flow.json'), 'utf8'),
      ),
      title: 'Vue to React',
      from: { framework: 'vue' },
      to: { framework: 'react' },
      toolVersion: '0.0.0',
    });
    assert.deepEqual(validateParityReport(r as never), []);
    assert.equal((r.corpus as { count: number }).count, 22);
  });

  it('rwa web report writes the file', async () => {
    const dir = out();
    const flowFile = path.join(dir, 'flow.json');
    fs.writeFileSync(flowFile, JSON.stringify(flow));
    const file = path.join(dir, 'proof-report.v0.json');
    const log = console.log;
    console.log = () => undefined;
    try {
      assert.equal(
        await webCommand([
          'report',
          dir,
          '--flow',
          flowFile,
          '--title',
          'T',
          '--from',
          'vue',
          '--to',
          'react',
          '--tool',
          'chrome=Chrome 1',
          '--out',
          file,
        ]),
        0,
      );
    } finally {
      console.log = log;
    }
    const r = JSON.parse(fs.readFileSync(file, 'utf8')) as Rep;
    assert.deepEqual(validateParityReport(r), []);
    assert.equal(r.environment.tools.chrome, 'Chrome 1');
  });
});
