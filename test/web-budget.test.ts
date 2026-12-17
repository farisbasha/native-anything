import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { PNG } from 'pngjs';
import { loadConfig } from '../src/core/config.js';
import { auditWaivers } from '../src/core/waivers/audit.js';
import {
  loadBudgetOverride,
  measurePixelNoise,
  resolvePixelBudget,
  WEB_PIXEL_BUDGET_WAIVER,
} from '../src/modes/app/web-budget.js';
import { webCommand } from '../src/modes/app/web-cli.js';

const WHY =
  'The original has a canvas clock that repaints eight pixels on every capture, measured over three runs.';

describe('pixel budget from the noise floor', () => {
  it('a clean original (0 px against itself) gives a budget of 0', () => {
    const b = resolvePixelBudget({ noiseDiffPx: [0, 0, 0] });
    assert.deepEqual(b, { maxDiffPx: 0, source: 'noise-floor', noisePairs: 3, noiseWorstPx: 0 });
  });

  it('a noisy original gives its worst pair', () => {
    assert.equal(resolvePixelBudget({ noiseDiffPx: [0, 7, 3] }).maxDiffPx, 7);
  });

  it('without a noise pair only the default thresholds judge, and the report says so', () => {
    assert.deepEqual(resolvePixelBudget({ noiseDiffPx: [] }), { source: 'default-thresholds' });
    assert.deepEqual(resolvePixelBudget({ noiseDiffPx: [0], tolerant: true }), {
      source: 'default-thresholds',
    });
  });

  it('the local ink-match limit is lowered only to what the original shows against itself', () => {
    assert.equal(
      resolvePixelBudget({ noiseDiffPx: [0], noiseLocalInkMatch: [100, 100] }).localInkMatch,
      undefined,
    );
    assert.equal(
      resolvePixelBudget({ noiseDiffPx: [9, 0], noiseLocalInkMatch: [92.5, 100] }).localInkMatch,
      92.5,
    );
    // a region the original shows at or above the judge default changes nothing; nothing measured, no limit change
    assert.equal(
      resolvePixelBudget({ noiseDiffPx: [3], noiseLocalInkMatch: [99.1] }).localInkMatch,
      undefined,
    );
    assert.equal(resolvePixelBudget({ noiseDiffPx: [], noiseLocalInkMatch: [] }).localInkMatch, undefined);
    assert.equal(
      resolvePixelBudget({ noiseDiffPx: [9], noiseLocalInkMatch: [92], tolerant: true }).localInkMatch,
      undefined,
    );
  });

  it('an override looser than the floor needs a justification the waiver audit accepts', () => {
    assert.throws(
      () => resolvePixelBudget({ noiseDiffPx: [0], override: { maxDiffPx: 5 } }),
      /looser than the measured noise floor \(0 px\).*justification is empty/s,
    );
    assert.throws(
      () => resolvePixelBudget({ noiseDiffPx: [0], override: { maxDiffPx: 5, justification: 'because' } }),
      /placeholder/,
    );
    const b = resolvePixelBudget({ noiseDiffPx: [0], override: { maxDiffPx: 5, justification: WHY } });
    assert.equal(b.maxDiffPx, 5);
    assert.equal(b.source, 'override');
    assert.equal(b.justification, WHY);
  });

  it('an override at or below the floor needs no justification', () => {
    assert.equal(resolvePixelBudget({ noiseDiffPx: [4], override: { maxDiffPx: 4 } }).maxDiffPx, 4);
    assert.equal(resolvePixelBudget({ noiseDiffPx: [4], override: { maxDiffPx: 2 } }).maxDiffPx, 2);
    assert.equal(resolvePixelBudget({ noiseDiffPx: [], override: { maxDiffPx: 0 } }).maxDiffPx, 0);
  });

  it('with no measured floor an override above 0 is looser than the strict default', () => {
    assert.throws(
      () => resolvePixelBudget({ noiseDiffPx: [], override: { maxDiffPx: 1 } }),
      /strict default \(0 px/,
    );
  });

  it('refuses a fractional or negative budget and an unusable noise pair', () => {
    assert.throws(() => resolvePixelBudget({ noiseDiffPx: [], override: { maxDiffPx: -1 } }), /whole number/);
    assert.throws(() => resolvePixelBudget({ noiseDiffPx: [Number.POSITIVE_INFINITY] }), /unusable/);
  });
});

function shot(w: number, h: number, dots: [number, number][] = []): Buffer {
  const img = new PNG({ width: w, height: h });
  for (let i = 0; i < w * h; i++) img.data.set([255, 255, 255, 255], i * 4);
  for (let y = 10; y < 30; y++)
    for (let x = 10; x < 200; x++) img.data.set([20, 20, 20, 255], (y * w + x) * 4);
  for (const [x, y] of dots) img.data.set([0, 0, 0, 255], (y * w + x) * 4);
  return PNG.sync.write(img);
}

const folder = (files: Record<string, Buffer>) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-budget-'));
  for (const [n, b] of Object.entries(files)) fs.writeFileSync(path.join(d, n), b);
  return d;
};

describe('rwa web compare --pixel budget', () => {
  const quiet = async (argv: string[]) => {
    const log = console.log;
    const err = console.error;
    console.log = () => undefined;
    console.error = () => undefined;
    try {
      return await webCommand(argv);
    } finally {
      console.log = log;
      console.error = err;
    }
  };
  const base = shot(320, 200);
  const dots = (n: number): [number, number][] => Array.from({ length: n }, (_, i) => [40 + i * 30, 100]);
  const original = folder({ 'home.png': base, 'home.tree.json': Buffer.from('{}') });
  const originalB = folder({ 'home.png': base, 'home.tree.json': Buffer.from('{}') });
  const noisy = folder({ 'home.png': shot(320, 200, dots(3)), 'home.tree.json': Buffer.from('{}') });
  const port = (n: number) => folder({ 'home.png': shot(320, 200, dots(n)) });
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-budget-out-')), 'pixel.json');
  const run = (extra: string[], p: string) =>
    quiet(['compare', original, p, '--pixel', '--device', 'desktop-1280', '--out', out, ...extra]);
  const report = () => JSON.parse(fs.readFileSync(out, 'utf8'));

  it('measures the noise of the original and derives a budget of 0', () => {
    assert.deepEqual(measurePixelNoise(original, originalB, 'desktop-1280'), [0]);
  });

  it('a clean original makes a 2 px difference in the port fail, with the budget in the report', async () => {
    assert.equal(await run(['--noise', `${original},${originalB}`], port(2)), 1);
    const r = report();
    assert.equal(r.budget.maxDiffPx, 0);
    assert.equal(r.budget.source, 'noise-floor');
    assert.equal(r.states.home.verdict, 'fail');
    assert.match(r.states.home.reasons[0], /budget of 0 px/);
  });

  it('the same difference passes under the default thresholds (--tolerant), which is why the budget exists', async () => {
    assert.equal(await run(['--tolerant'], port(2)), 0);
    assert.equal(report().budget.source, 'default-thresholds');
  });

  it('a noisy original widens the budget to exactly its own noise', async () => {
    assert.equal(await run(['--noise', `${original},${noisy}`], port(3)), 0);
    assert.equal(report().budget.maxDiffPx, 3);
    assert.equal(await run(['--noise', `${original},${noisy}`], port(4)), 1);
  });

  it('refuses a looser budget without a justification, accepts it with one', async () => {
    const noise = ['--noise', `${original},${originalB}`];
    assert.equal(await run([...noise, '--max-diff-px', '5'], port(4)), 2);
    assert.equal(await run([...noise, '--max-diff-px', '5', '--justification', WHY], port(4)), 0);
    assert.equal(report().budget.justification, WHY);
  });

  it('a budget from a config file is explained by its web-pixel-budget waiver', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-budget-cfg-'));
    const file = path.join(dir, 'rewrite-anything.config.json');
    fs.writeFileSync(file, JSON.stringify({ web: { pixelBudget: { maxDiffPx: 5 } } }));
    assert.equal(loadBudgetOverride(file)?.justification, undefined);
    assert.equal(await run(['--noise', `${original},${originalB}`, '--config', file], port(4)), 2);
    fs.writeFileSync(
      file,
      JSON.stringify({
        web: { pixelBudget: { maxDiffPx: 5 } },
        waivers: [
          {
            id: WEB_PIXEL_BUDGET_WAIVER,
            kind: 'threshold',
            scope: 'all',
            what: 'five pixels',
            justification: WHY,
          },
        ],
      }),
    );
    assert.equal(await run(['--noise', `${original},${originalB}`, '--config', file], port(4)), 0);
  });
});

describe('waiver audit of a web config', () => {
  const write = (cfg: unknown) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-webaudit-'));
    const file = path.join(dir, 'rewrite-anything.config.json');
    fs.writeFileSync(file, JSON.stringify(cfg));
    return file;
  };

  it('fails a pixel budget with no waiver entry, passes one with a real justification', () => {
    const web = { pixelBudget: { maxDiffPx: 5 } };
    const bad = auditWaivers(loadConfig(write({ web })), 'cfg');
    assert.equal(bad.pass, false);
    assert.match(
      bad.rows.find((r) => r.id === WEB_PIXEL_BUDGET_WAIVER)?.problems[0] ?? '',
      /no entry in "waivers"/,
    );
    const waivers = [
      {
        id: WEB_PIXEL_BUDGET_WAIVER,
        kind: 'threshold',
        scope: 'all',
        what: 'five pixels',
        justification: WHY,
      },
    ];
    assert.equal(auditWaivers(loadConfig(write({ web, waivers })), 'cfg').pass, true);
  });

  it('warns about a waiver whose budget was removed from the config', () => {
    const waivers = [
      {
        id: WEB_PIXEL_BUDGET_WAIVER,
        kind: 'threshold',
        scope: 'all',
        what: 'five pixels',
        justification: WHY,
      },
    ];
    const r = auditWaivers(loadConfig(write({ web: {}, waivers })), 'cfg');
    assert.equal(r.rows.find((x) => x.id === WEB_PIXEL_BUDGET_WAIVER)?.status, 'warn');
  });
});
