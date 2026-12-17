import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { PNG } from 'pngjs';
import { isBlankFrame } from '../src/core/util/png.js';
import { BLANK_RETAKES, ensureNotBlank, type StableShot } from '../src/modes/app/drivers/ios/capture.js';

const W = 120;
const H = 260;

function frame(kind: 'black' | 'white' | 'real'): PNG {
  const img = new PNG({ width: W, height: H });
  const v = kind === 'black' ? 0 : 255;
  img.data.fill(v);
  // The status bar clock is on screen even when the app is blank: it must not make the frame count as real.
  for (let y = 4; y < 12; y++) for (let x = 40; x < 80; x++) setPx(img, x, y, kind === 'black' ? 255 : 0);
  if (kind === 'real') {
    for (let y = 60; y < 90; y++) for (let x = 20; x < 100; x++) setPx(img, x, y, 40);
    for (let y = 120; y < 130; y++) for (let x = 20; x < 70; x++) setPx(img, x, y, 200);
  }
  return img;
}
function setPx(img: PNG, x: number, y: number, v: number) {
  const i = (y * img.width + x) * 4;
  img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
  img.data[i + 3] = 255;
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-blank-'));
const out = path.join(dir, 'shot.png');
const write = (kind: 'black' | 'white' | 'real'): StableShot => {
  fs.writeFileSync(out, PNG.sync.write(frame(kind)));
  return { file: out, captures: 1, stable: true, ms: 0 };
};
const label = { screen: 'today', side: 'original' };

describe('blank capture', () => {
  it('a black frame and a white frame are blank, a real screen is not', () => {
    assert.equal(isBlankFrame(frame('black')), true);
    assert.equal(isBlankFrame(frame('white')), true);
    assert.equal(isBlankFrame(frame('real')), false);
  });

  it('a real frame is taken once, with no retake', async () => {
    let retakes = 0;
    const r = await ensureNotBlank(write('real'), label, async () => {
      retakes++;
      return write('real');
    });
    assert.equal(retakes, 0);
    assert.equal(r.retakes, 0);
  });

  it('a blank frame is retaken until a real one comes, and the retakes are counted', async () => {
    const queue: Array<'black' | 'white' | 'real'> = ['white', 'real'];
    const r = await ensureNotBlank(write('black'), label, async () => write(queue.shift() ?? 'real'));
    assert.equal(r.retakes, 2);
  });

  it('three retakes that are all blank fail with the capture message, not a port failure', async () => {
    let retakes = 0;
    await assert.rejects(
      ensureNotBlank(write('black'), { screen: 'today', side: 'native' }, async () => {
        retakes++;
        return write('black');
      }),
      { message: 'capture failed: today, native' },
    );
    assert.equal(retakes, BLANK_RETAKES);
  });
});
