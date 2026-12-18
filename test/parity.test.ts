import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { PNG } from 'pngjs';

import { expandEnv, parseConfig } from '../src/core/config.js';
import { textWidth } from '../src/core/report/font.js';
import { DEFAULT_THRESHOLDS, judge } from '../src/core/scoring.js';
import { createImage, dominantShare, fillRect, lumaStdDev } from '../src/core/util/png.js';
import { compareFrames, type Element, extractElements } from '../src/modes/app/comparators/frames.js';
import {
  bestOffset,
  buildIgnoreMask,
  comparePngs,
  dominantColors,
} from '../src/modes/app/comparators/pixel.js';

const W = 90;
const H = 180;
const opts = { scale: 3, topMaskPt: 10, bottomMaskPt: 5, flats: ['#FFFFFF', '#F0F0F3'] };

/** White screen, a grey card and a black "text" block, like a tiny app screen. */
function screen(textX = 30): PNG {
  const img = createImage(W, H);
  fillRect(img, 6, 40, 78, 60, [240, 240, 243]);
  fillRect(img, textX, 60, 24, 9, [0, 0, 0]);
  return img;
}

describe('pixel parity', () => {
  it('identical screens score 100 everywhere', () => {
    const { result } = comparePngs(screen(), screen(), opts);
    assert.equal(result.rawMatch, 100);
    assert.equal(result.inkMatch, 100);
    assert.equal(result.diffPx, 0);
    assert.equal(result.largestClusterPx, 0);
  });

  it('a shifted text block hurts ink much more than raw', () => {
    const { result } = comparePngs(screen(30), screen(36), opts);
    assert.ok(result.rawMatch > 98, `raw ${result.rawMatch}`);
    assert.ok(result.inkMatch < 70, `ink ${result.inkMatch}`);
    assert.ok(result.clusters.length > 0);
  });

  it('ignores the status bar and declared masks', () => {
    const a = screen();
    const b = screen();
    fillRect(b, 0, 0, W, 20, [10, 10, 10]); // status bar area (top 10 pt = 30 px, 20 px drawn)
    fillRect(b, 60, 120, 9, 9, [200, 0, 0]); // dynamic region
    const { result } = comparePngs(a, b, { ...opts, masks: [{ x: 19, y: 39, w: 5, h: 5 }] });
    assert.equal(result.diffPx, 0);
  });

  it('throws a helpful error on size mismatch', () => {
    assert.throws(() => comparePngs(screen(), createImage(W - 1, H), opts), /sizes differ/);
  });

  it('auto flats pick colours that cover a large share', () => {
    const img = screen();
    const mask = buildIgnoreMask(W, H, opts);
    const flats = dominantColors(img, mask, 0.1);
    assert.deepEqual(flats.slice(0, 2), ['#FFFFFF', '#F0F0F3']);
  });

  it('a 1 px sliver is not a solid cluster, a moved block is', () => {
    const a = screen();
    const sliver = screen();
    fillRect(sliver, 10, 110, 60, 1, [0, 0, 0]);
    assert.equal(comparePngs(a, sliver, opts).result.largestClusterPx, 0);
    const moved = screen(50);
    assert.ok(comparePngs(a, moved, opts).result.largestClusterPx > 50);
  });

  it('bestOffset finds the shift that aligns a region', () => {
    const o = bestOffset(screen(30), screen(33), { x: 24, y: 54, w: 36, h: 21 });
    assert.equal(o.dx, 3);
    assert.equal(o.dy, 0);
    assert.ok(o.improvement > 0.9);
  });
});

describe('stable capture helpers', () => {
  it('flags blank and splash frames', () => {
    const black = createImage(W, H, [0, 0, 0]);
    assert.ok(lumaStdDev(black) < 0.01);
    const splash = createImage(W, H, [91, 91, 214]);
    fillRect(splash, 44, 88, 2, 2, [255, 255, 255]);
    assert.ok(dominantShare(splash) > 0.985);
    assert.ok(dominantShare(screen()) < 0.985);
  });
});

const hier = (els: Array<[string, number, number, number, number]>) => ({
  attributes: { bounds: '[0,0][0,0]' },
  children: [
    {
      attributes: { accessibilityText: 'App', bounds: '[0,0][393,852]' },
      children: els.map(([label, x, y, w, h]) => ({
        attributes: { accessibilityText: label, bounds: `[${x},${y}][${x + w},${y + h}]` },
      })),
    },
  ],
});

describe('element frames', () => {
  const filter = { topPt: 62, bottomPt: 818 };

  it('extracts labelled on-screen elements in reading order, skipping system ones', () => {
    const els = extractElements(
      hier([
        ['9:41', 50, 20, 40, 20],
        ['Title', 20, 100, 100, 20],
        ['Back', 16, 67, 40, 40],
        ['Vertical scroll bar, 1 page', 380, 60, 10, 700],
        ['Below', 20, 830, 100, 20],
      ]),
      filter,
    );
    assert.deepEqual(
      els.map((e) => e.label),
      ['Back', 'Title'],
    );
  });

  it('applies the 2 pt rule and the text-box rule', () => {
    const rn: Element[] = [
      { label: 'A', x: 16, y: 100, w: 300, h: 20 },
      { label: 'B', x: 16, y: 130, w: 40, h: 20 },
      { label: 'C', x: 16, y: 160, w: 40, h: 20 },
      { label: 'D', x: 16, y: 190, w: 40, h: 20 },
    ];
    const native: Element[] = [
      { label: 'A', x: 16, y: 100, w: 80, h: 20 }, // glyph box inside the stretched RN box
      { label: 'B', x: 17, y: 131, w: 40, h: 21 },
      { label: 'C', x: 16, y: 170, w: 40, h: 20 },
    ];
    const r = compareFrames(rn, native, 2);
    assert.deepEqual(
      r.rows.map((x) => x.status),
      ['text-box', 'ok', 'off', 'missing'],
    );
    assert.equal(r.missing, 1);
  });

  it('textBoxRule false: a width difference is off, not text-box (React Native on both sides)', () => {
    const rn: Element[] = [{ label: 'A', x: 16, y: 100, w: 300, h: 20 }];
    const native: Element[] = [{ label: 'A', x: 16, y: 100, w: 80, h: 20 }];
    assert.equal(compareFrames(rn, native, 2).rows[0].status, 'text-box');
    const r = compareFrames(rn, native, 2, { textBoxRule: false });
    assert.equal(r.rows[0].status, 'off');
    assert.equal(r.textBox, 0);
  });

  it('pairs repeated labels by position', () => {
    const rn: Element[] = [
      { label: 'T', x: 70, y: 300, w: 38, h: 20 },
      { label: 'T', x: 200, y: 300, w: 38, h: 20 },
    ];
    const native: Element[] = [
      { label: 'T', x: 200, y: 300, w: 38, h: 20 },
      { label: 'T', x: 70, y: 300, w: 38, h: 20 },
    ];
    assert.equal(compareFrames(rn, native, 2).withinPt, 2);
  });
});

describe('verdict', () => {
  const pixel = (ink: number, cluster = 0) =>
    ({
      inkMatch: ink,
      largestClusterPx: cluster,
      clusters: [{ x: 0, y: 0, w: 1, h: 1, pixels: cluster }],
    }) as Parameters<typeof judge>[0];
  const frames = (ok: number, total: number, missing = 0) => ({
    rnElements: total,
    nativeElements: total,
    matched: total - missing,
    missing,
    withinPt: ok,
    textBox: 0,
    worstDeltaPt: 0,
    extra: [],
    rows: [
      ...Array.from({ length: ok }, () => ({ status: 'ok' as const })),
      ...Array.from({ length: total - ok - missing }, () => ({
        status: 'off' as const,
        label: 'x',
        delta: 5,
      })),
      ...Array.from({ length: missing }, () => ({ status: 'missing' as const })),
    ],
  });

  it('passes only when pixels and frames pass', () => {
    // biome-ignore lint/suspicious/noExplicitAny: partial fixture
    assert.equal(judge(pixel(99), frames(10, 10) as any, DEFAULT_THRESHOLDS).status, 'pass');
    assert.equal(judge(pixel(99), null, DEFAULT_THRESHOLDS).status, 'candidate');
    // biome-ignore lint/suspicious/noExplicitAny: partial fixture
    assert.equal(judge(pixel(99), frames(9, 10, 1) as any, DEFAULT_THRESHOLDS).status, 'close');
    assert.equal(judge(pixel(99, 400), null, DEFAULT_THRESHOLDS).status, 'close');
    assert.equal(judge(pixel(97), null, DEFAULT_THRESHOLDS).status, 'close');
    assert.equal(judge(pixel(90), null, DEFAULT_THRESHOLDS).status, 'fail');
  });

  it('gate thresholds are the documented defaults', () => {
    assert.equal(DEFAULT_THRESHOLDS.inkMatch, 98.5);
    assert.equal(DEFAULT_THRESHOLDS.framePt, 2);
    assert.equal(DEFAULT_THRESHOLDS.maxClusterPx, 150);
  });
});

describe('config', () => {
  it('expands env vars and applies defaults', () => {
    // biome-ignore lint/suspicious/noTemplateCurlyInString: config placeholder syntax
    assert.equal(expandEnv('${A}/x', { A: '/tmp' }), '/tmp/x');
    process.env.NA_TEST_SCHEME = 'demo';
    const c = parseConfig(
      {
        // biome-ignore lint/suspicious/noTemplateCurlyInString: config placeholder syntax
        original: { bundleId: 'a.b', scheme: '${NA_TEST_SCHEME}' },
        native: { bundleId: 'a.c', app: 'build/A.app' },
        screens: [{ name: 'home', route: '/' }],
      },
      '/tmp/proj',
    );
    assert.equal(c.original.scheme, 'demo');
    assert.equal(c.native.routeMode, 'launch-arg');
    assert.equal(c.thresholds.inkMatch, 98.5);
    assert.equal(c.statusBarPt, 62);
  });

  it('reports every problem at once', () => {
    assert.throws(
      () => parseConfig({ screens: [{ name: 'a b', route: '/' }] }, '/tmp'),
      (e: Error) =>
        /original.bundleId/.test(e.message) && /native.app/.test(e.message) && /simple id/.test(e.message),
    );
  });
});

describe('gif font', () => {
  it('measures text', () => {
    assert.equal(textWidth('AB', 2), 22);
  });
});
