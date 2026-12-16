import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { PNG } from 'pngjs';

import {
  confirmShotAfterHierarchy,
  pngPixelsEqual,
  type StableShot,
} from '../src/modes/app/drivers/ios/capture.js';

function writePng(file: string, shade: number): void {
  const img = new PNG({ width: 4, height: 4 });
  img.data.fill(shade);
  fs.writeFileSync(file, PNG.sync.write(img));
}

function fixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-confirm-'));
  return { dir, out: path.join(dir, 'original.png') };
}

/** A fake screenshotter that returns the given shades one after the other (the last one repeats). */
function shooter(shades: number[], stable = true) {
  let i = 0;
  return async (_udid: string, file: string): Promise<StableShot> => {
    writePng(file, shades[Math.min(i++, shades.length - 1)]);
    return { file, captures: 3, stable, ms: 1 };
  };
}

describe('confirmShotAfterHierarchy', () => {
  it('keeps the first frame when the retake agrees', async () => {
    const { dir, out } = fixture();
    writePng(out, 200);
    const r = await confirmShotAfterHierarchy('u', out, { shoot: shooter([200]), backoffMs: 0 });
    assert.deepEqual(r, { replaced: false, attempts: 1 });
    assert.ok(!fs.existsSync(`${out}.confirm.png`));
    fs.rmSync(dir, { recursive: true });
  });

  it('replaces a splash frame with the later one and confirms it', async () => {
    const { dir, out } = fixture();
    writePng(out, 10); // the splash
    const r = await confirmShotAfterHierarchy('u', out, { shoot: shooter([200, 200]), backoffMs: 0 });
    assert.equal(r.replaced, true);
    assert.equal(r.attempts, 2);
    const probe = path.join(dir, 'probe.png');
    writePng(probe, 200);
    assert.ok(pngPixelsEqual(out, probe));
    fs.rmSync(dir, { recursive: true });
  });

  it('fails with a clear error when the screen never settles', async () => {
    const { dir, out } = fixture();
    writePng(out, 10);
    await assert.rejects(
      confirmShotAfterHierarchy('u', out, {
        shoot: shooter([20, 40, 60, 80, 100]),
        attempts: 3,
        backoffMs: 0,
      }),
      /never settled after the hierarchy was read \(3 attempts\)/,
    );
    fs.rmSync(dir, { recursive: true });
  });

  it('does not accept an unstable retake', async () => {
    const { dir, out } = fixture();
    writePng(out, 200);
    await assert.rejects(
      confirmShotAfterHierarchy('u', out, { shoot: shooter([200], false), attempts: 2, backoffMs: 0 }),
      /never settled/,
    );
    fs.rmSync(dir, { recursive: true });
  });
});
