import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { PNG } from 'pngjs';

import { writeBothBoard } from '../src/core/report/both.js';
import { createImage } from '../src/core/util/png.js';

function fakeBoard(dir: string, status: string, ink: number): void {
  fs.mkdirSync(path.join(dir, 'img'), { recursive: true });
  for (const f of ['today-original.png', 'today-native.png']) {
    fs.writeFileSync(path.join(dir, 'img', f), PNG.sync.write(createImage(4, 8)));
  }
  fs.writeFileSync(
    path.join(dir, 'board.json'),
    JSON.stringify({
      title: 't',
      thresholds: { inkMatch: 98.5, maxClusterPx: 150, framePt: 2 },
      screens: [
        {
          screen: 'today',
          route: '/',
          status,
          iterations: 3,
          firstInk: 90,
          ink,
          largestClusterPx: 12,
          frames: { rnElements: 9, withinPt: 7, textBox: 2, missing: 0 },
          note: 'Home <3 habits>',
        },
      ],
    }),
  );
}

describe('both-natives board', () => {
  it('puts the iOS and Android measurements side by side, escaped, self-contained', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-both-'));
    try {
      fakeBoard(path.join(tmp, 'ios'), 'pass', 99.1);
      fakeBoard(path.join(tmp, 'and'), 'close', 97.2);
      const r = writeBothBoard(
        'Both',
        { dir: path.join(tmp, 'ios'), platform: 'iOS', nativeName: 'SwiftUI', device: 'iPhone 16' },
        { dir: path.join(tmp, 'and'), platform: 'Android', nativeName: 'Jetpack Compose', device: 'A22' },
        path.join(tmp, 'out'),
      );
      assert.equal(r.screens, 1);
      const html = fs.readFileSync(r.html, 'utf8');
      assert.match(html, /iOS: 1\/1 at parity/);
      assert.match(html, /Android: 0\/1 at parity/);
      assert.match(html, /<b>99.1%<\/b> ink/);
      assert.match(html, /<b>97.2%<\/b> ink/);
      assert.match(html, /Home &lt;3 habits&gt;/);
      assert.ok(fs.existsSync(path.join(tmp, 'out', 'img', 'android', 'today-native.png')));
      assert.ok(fs.existsSync(path.join(tmp, 'out', 'img', 'ios', 'today-original.png')));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('says what is missing when a board was never written', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-both-'));
    try {
      assert.throws(
        () =>
          writeBothBoard(
            'x',
            { dir: tmp, platform: 'iOS', nativeName: 'SwiftUI', device: '' },
            { dir: tmp, platform: 'Android', nativeName: 'Compose', device: '' },
            path.join(tmp, 'o'),
          ),
        /no board.json/,
      );
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
