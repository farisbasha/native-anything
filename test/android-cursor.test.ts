import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PNG } from 'pngjs';

import {
  CURSOR_RETAKES,
  cursorVisibleFrame,
  focusedEditable,
  regionInk,
} from '../src/modes/app/drivers/android/cursor.js';
import { parseUiDump } from '../src/modes/app/drivers/android/uidump.js';

const W = 60;
const H = 40;
const FIELD = { x: 10, y: 10, w: 40, h: 20 };

/** A field with grey text; `cursor` adds a 2 px bar after the text. */
function frame(cursor: boolean, text = true): Buffer {
  const img = new PNG({ width: W, height: H });
  for (let i = 0; i < img.data.length; i += 4) {
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 250;
    img.data[i + 3] = 255;
  }
  const px = (x: number, y: number, v: number) => {
    const i = (y * W + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
  };
  if (text) for (let y = 14; y < 24; y++) for (let x = 12; x < 30; x += 3) px(x, y, 60);
  if (cursor) for (let y = 13; y < 26; y++) for (let x = 32; x < 34; x++) px(x, y, 30);
  return PNG.sync.write(img);
}

/** A fake screenshot source: returns the frames in order, then the last one forever. */
function source(frames: Buffer[]) {
  let n = 0;
  const take = async () => frames[Math.min(n++, frames.length - 1)];
  return { take, taken: () => n };
}
const noWait = async () => {};

describe('android cursor phase', () => {
  it('finds the focused EditText in a uiautomator dump, and nothing without one', () => {
    const xml =
      '<hierarchy><node class="android.widget.FrameLayout" focused="false" bounds="[0,0][60,40]">' +
      '<node class="android.widget.EditText" focused="true" text="a" bounds="[10,10][50,30]"/>' +
      '<node class="android.widget.EditText" focused="false" bounds="[10,30][50,40]"/></node></hierarchy>';
    assert.deepEqual(focusedEditable(parseUiDump(xml)), FIELD);
    assert.equal(focusedEditable(parseUiDump(xml.replace('focused="true"', 'focused="false"'))), null);
    const button = xml.replace(
      'android.widget.EditText" focused="true"',
      'android.widget.Button" focused="true"',
    );
    assert.equal(focusedEditable(parseUiDump(button)), null);
  });

  it('counts the cursor as ink of the field', () => {
    const on = PNG.sync.read(frame(true));
    const off = PNG.sync.read(frame(false));
    assert.ok(regionInk(on, FIELD) > regionInk(off, FIELD));
  });

  it('cursor on in the first frame: keeps that frame once the other phase is seen', async () => {
    const first = frame(true);
    const s = source([frame(false), frame(true)]);
    const r = await cursorVisibleFrame(s.take, first, FIELD, { wait: noWait });
    assert.equal(r.phase, 'visible');
    assert.ok(r.png.equals(first));
    assert.equal(r.frames, 2);
  });

  it('cursor off, then on: keeps the frame with the cursor', async () => {
    const on = frame(true);
    const s = source([frame(false), on, frame(false)]);
    const r = await cursorVisibleFrame(s.take, frame(false), FIELD, { wait: noWait });
    assert.equal(r.phase, 'visible');
    assert.ok(r.png.equals(on));
    assert.equal(s.taken(), 2);
  });

  it('cursor never on: stops after the retakes and keeps the frame as it is, so the difference stays a finding', async () => {
    const first = frame(false);
    const s = source([frame(false)]);
    const r = await cursorVisibleFrame(s.take, first, FIELD, { wait: noWait });
    assert.equal(r.phase, 'steady');
    assert.ok(r.png.equals(first));
    assert.equal(s.taken(), CURSOR_RETAKES);
    assert.equal(r.frames, CURSOR_RETAKES + 1);
  });

  it('a change outside the field does not count as a cursor phase', async () => {
    const first = frame(false);
    const other = PNG.sync.read(frame(false));
    for (let x = 0; x < W; x++) other.data[(2 * W + x) * 4] = 0; // row 2, above the field
    const s = source([PNG.sync.write(other)]);
    const r = await cursorVisibleFrame(s.take, first, FIELD, { wait: noWait });
    assert.equal(r.phase, 'steady');
    assert.ok(r.png.equals(first));
  });
});
