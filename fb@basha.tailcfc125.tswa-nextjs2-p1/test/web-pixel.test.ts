import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { PNG } from 'pngjs';
import { findChrome, PROFILES, serveStatic, WebSession } from '../src/modes/app/drivers/web/capture.js';
import { loadFlow } from '../src/modes/app/drivers/web/flow.js';
import { comparePixelState } from '../src/modes/app/web-pixel.js';

function page(
  w: number,
  h: number,
  paint?: (set: (x: number, y: number, rgb: [number, number, number]) => void) => void,
): PNG {
  const img = new PNG({ width: w, height: h });
  const set = (x: number, y: number, [r, g, b]: [number, number, number]) => {
    const i = (y * w + x) * 4;
    img.data[i] = r;
    img.data[i + 1] = g;
    img.data[i + 2] = b;
    img.data[i + 3] = 255;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) set(x, y, [255, 255, 255]);
  // a heading bar and a card, so there is ink to compare
  for (let y = 10; y < 30; y++) for (let x = 10; x < 200; x++) set(x, y, [20, 20, 20]);
  for (let y = 60; y < 140; y++) for (let x = 10; x < 300; x++) set(x, y, [92, 184, 92]);
  paint?.(set);
  return img;
}

const write = (dir: string, name: string, img: PNG) => {
  const f = path.join(dir, name);
  fs.writeFileSync(f, PNG.sync.write(img));
  return f;
};

describe('web pixel (replica) check', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-webpx-'));
  const a = write(dir, 'a.png', page(320, 200));

  it('knows a desktop profile for web pairs', () => {
    assert.deepEqual(PROFILES['desktop-1280'], { width: 1280, height: 900, scale: 1, mobile: false });
  });

  it('passes identical screenshots', () => {
    const r = comparePixelState(a, write(dir, 'same.png', page(320, 200)), { device: 'desktop-1280' });
    assert.equal(r.verdict, 'pass');
    assert.equal(r.pixel.diffPx, 0);
  });

  it('fails a shifted block and writes a diff image', () => {
    const shifted = page(320, 200, (set) => {
      for (let y = 100; y < 140; y++) for (let x = 10; x < 300; x++) set(x, y, [255, 255, 255]);
      for (let y = 140; y < 180; y++) for (let x = 10; x < 300; x++) set(x, y, [92, 184, 92]);
    });
    const diff = path.join(dir, 'diff', 'x.diff.png');
    const r = comparePixelState(a, write(dir, 'shift.png', shifted), {
      device: 'desktop-1280',
      diffOut: diff,
    });
    assert.equal(r.verdict, 'fail');
    assert.ok(r.pixel.largestClusterPx > 150);
    assert.ok(fs.existsSync(diff));
  });

  it('fails a card painted in the wrong flat colour', () => {
    const wrong = page(320, 200, (set) => {
      for (let y = 60; y < 140; y++) for (let x = 10; x < 300; x++) set(x, y, [60, 150, 60]);
    });
    const r = comparePixelState(a, write(dir, 'colour.png', wrong), { device: 'desktop-1280' });
    assert.equal(r.verdict, 'fail');
  });

  it('a pixel budget fails a difference the default thresholds forgive', () => {
    // a speck of 4 px: fewer than the 8 px a region needs to count as a changed element (web-pixel-local.ts)
    const dot = page(320, 200, (set) => {
      for (let x = 20; x < 24; x++) set(x, 20, [255, 255, 255]);
    });
    const f = write(dir, 'dot.png', dot);
    assert.equal(comparePixelState(a, f, { device: 'desktop-1280' }).verdict, 'pass');
    const strict = comparePixelState(a, f, { device: 'desktop-1280', maxDiffPx: 0 });
    assert.equal(strict.verdict, 'fail');
    assert.match(strict.reasons[0], /budget of 0 px/);
  });

  it('fails when the screenshot sizes differ', () => {
    const r = comparePixelState(a, write(dir, 'size.png', page(320, 220)), { device: 'desktop-1280' });
    assert.equal(r.verdict, 'fail');
    assert.match(r.reasons[0], /sizes differ/);
  });

  it('rejects an unknown device', () => {
    assert.throws(() => comparePixelState(a, a, { device: 'nope' }), /unknown device/);
  });
});

describe('web pixel check: local ink match (default thresholds)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-webpx-local-'));
  const a = write(dir, 'a.png', page(320, 200));
  const white: [number, number, number] = [255, 255, 255];

  it('fails a changed label that is small against the whole screen but large where it is', () => {
    // 24 px of the heading bar repainted: 99.9 % of the whole screen's ink still matches, but 20 % of the ink around it does not
    const changed = write(
      dir,
      'label.png',
      page(320, 200, (set) => {
        for (let y = 14; y < 18; y++) for (let x = 20; x < 26; x++) set(x, y, white);
      }),
    );
    const r = comparePixelState(a, changed, { device: 'desktop-1280' });
    assert.ok(r.pixel.inkMatch > 98.5, `whole-screen ink match ${r.pixel.inkMatch}`);
    assert.equal(r.verdict, 'fail');
    assert.match(r.reasons[0], /^local ink match \d+(\.\d+)?% < 98\.5% around \(\d+, \d+\)/);
    assert.equal(r.local?.diffPx, 24);
  });

  it('a budget only adds to the local rule: a justified budget above the difference does not forgive a changed label', () => {
    const changed = write(
      dir,
      'label2.png',
      page(320, 200, (set) => {
        for (let y = 14; y < 18; y++) for (let x = 20; x < 26; x++) set(x, y, white);
      }),
    );
    const budgeted = comparePixelState(a, changed, { device: 'desktop-1280', maxDiffPx: 400 });
    assert.equal(budgeted.verdict, 'fail');
    assert.match(budgeted.reasons[0], /^local ink match/);
  });

  it('a noisy original lowers the local limit to its own worst region and no further', () => {
    const changed = write(
      dir,
      'label3.png',
      page(320, 200, (set) => {
        for (let y = 14; y < 18; y++) for (let x = 20; x < 26; x++) set(x, y, white);
      }),
    );
    const own = comparePixelState(a, changed, { device: 'desktop-1280' }).local?.inkMatch ?? 100;
    // the original shows this region against itself: the port may differ in it by as much, not by more
    assert.equal(
      comparePixelState(a, changed, { device: 'desktop-1280', maxDiffPx: 24, localInkMatch: own }).verdict,
      'pass',
    );
    assert.equal(
      comparePixelState(a, changed, { device: 'desktop-1280', maxDiffPx: 24, localInkMatch: own - 1 })
        .verdict,
      'pass',
    );
    assert.equal(
      comparePixelState(a, changed, { device: 'desktop-1280', maxDiffPx: 24, localInkMatch: own + 1 })
        .verdict,
      'fail',
      'worse than the original shows against itself',
    );
    // a limit above the judge default is capped at the default: it is never raised
    const high = comparePixelState(a, changed, { device: 'desktop-1280', maxDiffPx: 24, localInkMatch: 100 });
    assert.match(high.reasons[0], /< 98\.5%/);
  });

  it('forgives scattered edge pixels: 10 px spread over a 50 px word are 0.9 % of the ink around them', () => {
    const edges = write(
      dir,
      'edges.png',
      page(320, 200, (set) => {
        for (let k = 0; k < 10; k++) set(20 + k * 5, 20, white);
      }),
    );
    const r = comparePixelState(a, edges, { device: 'desktop-1280' });
    assert.equal(r.verdict, 'pass');
    assert.ok((r.local?.inkMatch ?? 0) >= 98.5);
  });

  it('leaves a speck of fewer than 8 pixels to the strict budget', () => {
    const speck = write(
      dir,
      'speck.png',
      page(320, 200, (set) => {
        for (let x = 20; x < 27; x++) set(x, 20, white);
      }),
    );
    assert.equal(comparePixelState(a, speck, { device: 'desktop-1280' }).verdict, 'pass');
    assert.equal(comparePixelState(a, speck, { device: 'desktop-1280', maxDiffPx: 0 }).verdict, 'fail');
  });

  it('judges a region of a clean pair as nothing: no local field, no reason', () => {
    const r = comparePixelState(a, write(dir, 'same2.png', page(320, 200)), { device: 'desktop-1280' });
    assert.equal(r.local, undefined);
    assert.deepEqual(r.reasons, []);
  });
});

describe('flow files', () => {
  it('accepts a per-state start path', () => {
    const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-flow-')), 'flow.json');
    fs.writeFileSync(f, JSON.stringify({ start: '/#/', states: [{ name: 'login', start: '/#/login' }] }));
    assert.equal(loadFlow(f).states[0].start, '/#/login');
  });
});

const chrome = (() => {
  try {
    return findChrome();
  } catch {
    return null;
  }
})();

describe('web driver: hash navigation', { skip: chrome ? false : 'Chrome not installed' }, () => {
  it('goto between two hash routes changes the fragment without waiting for a load event', async () => {
    const srv = await serveStatic(path.join(import.meta.dirname, '../../test/fixtures/web'));
    const s = await WebSession.open({ profile: PROFILES['desktop-1280'] });
    try {
      await s.goto(`${srv.url}/#/one`);
      assert.equal(await s.eval('location.hash'), '#/one');
      await s.goto(`${srv.url}/#/two`);
      assert.equal(await s.eval('location.hash'), '#/two');
      assert.equal(await s.eval('window.innerWidth'), 1280);
    } finally {
      await s.close();
      await srv.close();
    }
  });
});
