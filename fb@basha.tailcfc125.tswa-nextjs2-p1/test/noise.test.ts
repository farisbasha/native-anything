import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import type { PNG } from 'pngjs';

import { parseConfig } from '../src/core/config.js';
import { boardToParityReport } from '../src/core/report/parity-report.js';
import { validateParityReport } from '../src/core/schema/validate.js';
import { DEFAULT_THRESHOLDS } from '../src/core/scoring.js';
import { createImage, fillRect, writePng } from '../src/core/util/png.js';
import type { Element } from '../src/modes/app/comparators/frames.js';
import {
  applyNoiseFloor,
  DEFAULT_NOISE,
  deriveThresholds,
  measureNoiseFloor,
  measureScreenNoise,
  noiseFloorForReport,
  readNoiseFloor,
  summariseNoise,
} from '../src/modes/app/noise.js';

const opts = { scale: 3, topMaskPt: 10, bottomMaskPt: 5, flats: ['#FFFFFF', '#F0F0F3'] };

/** White screen with a grey card and a black text block at `x`. */
function screen(x = 30, extra?: (img: PNG) => void): PNG {
  const img = createImage(90, 180);
  fillRect(img, 6, 40, 78, 60, [240, 240, 243]);
  fillRect(img, x, 60, 24, 9, [0, 0, 0]);
  extra?.(img);
  return img;
}
const el = (label: string, x: number, y: number): Element => ({ label, x, y, w: 50, h: 20 });

describe('noise floor', () => {
  it('a perfectly stable original has a 100 % floor and leaves the defaults untouched', () => {
    const caps = [1, 2, 3].map(() => ({ png: screen(), elements: [el('A', 10, 100)] }));
    const n = measureScreenNoise('home', caps, opts, 2);
    assert.equal(n.pairs.length, 3);
    assert.equal(n.worstInkMatch, 100);
    assert.equal(n.worstClusterPx, 0);
    assert.equal(n.worstFrameDeltaPt, 0);
    const d = deriveThresholds(DEFAULT_THRESHOLDS, [n]);
    assert.equal(d.usable, true);
    assert.deepEqual(d.thresholds, DEFAULT_THRESHOLDS);
    assert.deepEqual(d.adjustments, []);
  });

  it('a moving original loosens the thresholds just enough, and says why', () => {
    const caps = [
      { png: screen(30), elements: [el('A', 10, 100)] },
      { png: screen(31), elements: [el('A', 10, 104)] },
    ];
    const n = measureScreenNoise('home', caps, opts, 2);
    assert.ok(n.worstInkMatch < 100, `ink ${n.worstInkMatch}`);
    assert.equal(n.worstFrameDeltaPt, 4);
    const d = deriveThresholds(DEFAULT_THRESHOLDS, [n], { ...DEFAULT_NOISE, unstableInk: 50 });
    assert.equal(d.usable, true);
    assert.ok(d.thresholds.inkMatch < DEFAULT_THRESHOLDS.inkMatch);
    assert.equal(d.thresholds.framePt, 4);
    assert.ok(d.adjustments.some((a) => a.startsWith('inkMatch')));
    assert.ok(d.adjustments.some((a) => a.startsWith('framePt')));
    // never tightened below the defaults
    assert.ok(d.thresholds.maxClusterPx >= DEFAULT_THRESHOLDS.maxClusterPx);
    assert.ok(d.thresholds.closeInkMatch <= d.thresholds.inkMatch);
  });

  it('an unstable original is not derived from: defaults stay and the screen is listed', () => {
    const caps = [
      { png: screen(10), elements: null },
      { png: screen(60), elements: null },
    ];
    const r = summariseNoise('light', [measureScreenNoise('clock', caps, opts, 2)], DEFAULT_THRESHOLDS);
    assert.deepEqual(r.unstable, ['clock']);
    assert.equal(r.derived.usable, false);
    assert.deepEqual(r.derived.thresholds, DEFAULT_THRESHOLDS);
  });

  it('needs at least two captures', () => {
    assert.throws(() => measureScreenNoise('x', [{ png: screen(), elements: null }], opts, 2), /at least 2/);
  });

  it('works offline on recorded captures, writes noise-floor.json and applies it to the config', async () => {
    const root = fs.mkdtempSync(path.join(process.env.NA_TEST_TMP ?? os.tmpdir(), 'rwa-noise-'));
    try {
      const cfg = parseConfig(
        {
          original: { bundleId: 'o', scheme: 's' },
          native: { bundleId: 'n', app: 'a.app' },
          screens: [{ name: 'home', route: '/' }],
          scale: 3,
          statusBarPt: 10,
          homeIndicatorPt: 5,
          flats: ['#FFFFFF', '#F0F0F3'],
          outDir: 'out',
        },
        root,
      );
      for (const [i, x] of [30, 30, 31].entries()) {
        const dir = path.join(cfg.outDir, 'noise', 'light', 'home', String(i + 1).padStart(2, '0'));
        fs.mkdirSync(dir, { recursive: true });
        writePng(path.join(dir, 'original.png'), screen(x));
      }
      const r = await measureNoiseFloor(cfg, cfg.screens, { captures: 3 });
      assert.equal(r.captures, 3);
      assert.equal(r.pairsPerScreen, 3);
      assert.equal(r.screens[0].worstFrameDeltaPt, null);
      assert.ok(fs.existsSync(path.join(cfg.outDir, 'noise', 'light', 'noise-floor.json')));
      assert.equal(readNoiseFloor(cfg)?.worstInkMatch, r.worstInkMatch);
      const before = cfg.thresholds.inkMatch;
      const moved = applyNoiseFloor(cfg);
      if (r.derived.usable && r.worstInkMatch - 0.25 < before) assert.ok(cfg.thresholds.inkMatch < before);
      else assert.deepEqual(moved, []);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('without recorded captures and without a simulator it explains what to do', async () => {
    const root = fs.mkdtempSync(path.join(process.env.NA_TEST_TMP ?? os.tmpdir(), 'rwa-noise-'));
    try {
      const cfg = parseConfig(
        {
          original: { bundleId: 'o', scheme: 's' },
          native: { bundleId: 'n', app: 'a.app' },
          screens: [{ name: 'home', route: '/' }],
        },
        root,
      );
      await assert.rejects(measureNoiseFloor(cfg, cfg.screens), /no recorded captures/);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('a measured floor fills noiseFloor in a valid parity report; unmeasured stays honest', () => {
    const caps = [
      { png: screen(30), elements: null },
      { png: screen(30), elements: null },
    ];
    const noise = summariseNoise(
      'light',
      [measureScreenNoise('settings', caps, opts, 2)],
      DEFAULT_THRESHOLDS,
    );
    const board = {
      title: 'T',
      generated: '2026-12-15 10:00',
      thresholds: DEFAULT_THRESHOLDS,
      flats: ['#FFFFFF'],
      screens: [
        {
          screen: 'settings',
          route: '/settings',
          status: 'pass' as const,
          iterations: 1,
          ink: 99,
          frames: null,
        },
      ],
    };
    const measured = boardToParityReport(board as never, {
      toolVersion: '0',
      noiseFloor: noiseFloorForReport(noise),
    });
    assert.deepEqual(validateParityReport(measured), []);
    const nf = measured.noiseFloor as Record<string, unknown>;
    assert.equal(nf.status, 'measured');
    assert.equal(nf.captures, 2);
    const unmeasured = boardToParityReport(board as never, { toolVersion: '0' });
    assert.equal((unmeasured.noiseFloor as { status: string }).status, 'not-measured');
    assert.deepEqual(validateParityReport(unmeasured), []);
  });
});
