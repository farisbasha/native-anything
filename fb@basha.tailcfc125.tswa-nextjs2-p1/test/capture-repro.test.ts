import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { PNG } from 'pngjs';
import { resize } from '../src/core/util/png.js';
import { comparePngs } from '../src/modes/app/comparators/pixel.js';

// scripts/trust/check-captures.mjs on a tiny fixture repository: it passes when the report reproduces and fails on a
// perturbed capture, a wrong recorded number, an unlisted pixel report, a missing or wrong thumbnail.
const root = path.resolve(import.meta.dirname, '../..');
const script = path.join(root, 'scripts/trust/check-captures.mjs');

function shot(block: [number, number, number, number] | null, w = 393, h = 300): PNG {
  const img = new PNG({ width: w, height: h });
  img.data.fill(255);
  if (block) {
    const [x0, y0, x1, y1] = block;
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const i = (y * w + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = 0;
      }
  }
  return img;
}
const write = (f: string, png: PNG) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, PNG.sync.write(png));
};

interface Fixture {
  dir: string;
  manifest: string;
  report: string;
}

function fixture(): Fixture {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-capture-'));
  const a = shot([20, 50, 200, 80]);
  const b = shot([20, 50, 200, 83]); // a 3 px taller block: a real, small difference
  write(path.join(dir, 'caps/home/original.png'), a);
  write(path.join(dir, 'caps/home/native.png'), b);
  write(path.join(dir, 'img/home-original.png'), resize(a, 393));
  write(path.join(dir, 'img/home-native.png'), resize(b, 393));
  const r = comparePngs(a, b, { scale: 1, topMaskPt: 0, bottomMaskPt: 0, flats: ['#FFFFFF'] }).result;
  const report = {
    tool: { name: 'rewrite-anything', version: '0.0.1' },
    mode: 'app',
    comparator: { id: 'replica', flats: ['#FFFFFF'] },
    results: [
      {
        id: 'home',
        status: 'fail',
        metrics: {
          inkMatch: r.inkMatch,
          contentMatch: r.contentMatch,
          rawMatch: r.rawMatch,
          largestClusterPx: r.largestClusterPx,
        },
      },
    ],
  };
  fs.mkdirSync(path.join(dir, 'proof'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'proof/proof-report.v0.json'), JSON.stringify(report));
  const manifest = {
    sets: [
      {
        id: 'toy',
        report: 'proof/proof-report.v0.json',
        judgeVersion: '0.0.1',
        captures: { original: 'caps/{screen}/original.png', native: 'caps/{screen}/native.png' },
        geometry: { scale: 1, topPt: 0, bottomPt: 0 },
        thumbnails: 'img',
      },
    ],
    displayOnly: [],
  };
  const mf = path.join(dir, 'capture-sets.json');
  fs.writeFileSync(mf, JSON.stringify(manifest));
  return { dir, manifest: mf, report: path.join(dir, 'proof/proof-report.v0.json') };
}
const run = (fx: Fixture, ...extra: string[]) =>
  spawnSync('node', [script, '--root', fx.dir, '--manifest', fx.manifest, ...extra], { encoding: 'utf8' });

describe('capture sets reproduce their recorded numbers (scripts/trust/check-captures.mjs)', () => {
  it('passes when the report reproduces from the captures', () => {
    const r = run(fixture());
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.match(r.stdout, /ok\s+toy\/home/);
  });

  it('fails when a capture pixel block is perturbed', () => {
    const fx = fixture();
    write(path.join(fx.dir, 'caps/home/native.png'), shot([20, 50, 200, 95]));
    const r = run(fx);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /toy\/home.*recorded/);
  });

  it('fails when the recorded number is wrong', () => {
    const fx = fixture();
    const rep = JSON.parse(fs.readFileSync(fx.report, 'utf8'));
    rep.results[0].metrics.inkMatch -= 0.5;
    fs.writeFileSync(fx.report, JSON.stringify(rep));
    const r = run(fx);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /inkMatch recorded/);
  });

  it('fails when the manifest names another judge version than the report', () => {
    const fx = fixture();
    const m = JSON.parse(fs.readFileSync(fx.manifest, 'utf8'));
    m.sets[0].judgeVersion = '9.9.9';
    fs.writeFileSync(fx.manifest, JSON.stringify(m));
    assert.equal(run(fx).status, 1);
  });

  it('fails on a pixel proof report that is not listed anywhere, and accepts it once it is displayOnly with a reason', () => {
    const fx = fixture();
    const other = JSON.parse(fs.readFileSync(fx.report, 'utf8'));
    other.results[0].metrics.inkMatch = 90;
    fs.mkdirSync(path.join(fx.dir, 'examples/x'), { recursive: true });
    fs.writeFileSync(path.join(fx.dir, 'examples/x/proof-report.v0.json'), JSON.stringify(other));
    const r = run(fx);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /examples\/x\/proof-report\.v0\.json: a pixel proof report/);
    const m = JSON.parse(fs.readFileSync(fx.manifest, 'utf8'));
    m.displayOnly = [{ report: 'examples/x/proof-report.v0.json', reason: 'captures not kept' }];
    fs.writeFileSync(fx.manifest, JSON.stringify(m));
    assert.equal(run(fx).status, 0);
    m.displayOnly[0].reason = '';
    fs.writeFileSync(fx.manifest, JSON.stringify(m));
    assert.equal(run(fx).status, 1);
  });

  it('accepts a byte-identical copy of a listed report', () => {
    const fx = fixture();
    fs.mkdirSync(path.join(fx.dir, 'packs/p'), { recursive: true });
    fs.copyFileSync(fx.report, path.join(fx.dir, 'packs/p/proof-report.v0.json'));
    assert.equal(run(fx).status, 0);
  });

  it('fails when a thumbnail is not the resize of its capture', () => {
    const fx = fixture();
    write(path.join(fx.dir, 'img/home-native.png'), shot([20, 50, 200, 90]));
    const r = run(fx);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /is not the 393 px resize/);
  });

  it('fails when a capture is missing', () => {
    const fx = fixture();
    fs.rmSync(path.join(fx.dir, 'caps/home/original.png'));
    assert.equal(run(fx).status, 1);
  });

  it('--sample re-judges fewer screens but still runs the structural checks', () => {
    const fx = fixture();
    fs.copyFileSync(fx.report, path.join(fx.dir, 'proof/copy.json'));
    const r = run(fx, '--sample', '1', '--seed', 'abc');
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /sample 1 per set/);
  });
});
