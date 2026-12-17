import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

// Pack rule text.11: React Native 0.88 and later add 0.001 pt before rounding a measured text size up to the pixel grid
// (internal_roundTextMeasurementToPixelGrid, TextMeasurementRounding.h); 0.87 and older round up as is. The expected
// pixels for 20.0 and 20.1 pt are the ones RN's own unit test asserts (TextLayoutManagerTest.cpp, react-native 0.88.1:
// 20.0 -> 61, 20.1 -> 61 at scale 3). 24 -> 73 is the Streakly chevron (lineHeight 24), measured on the original.
// 23.9993 -> 73 only holds when the epsilon is added in points, before scaling, as RN does.
const root = path.resolve(import.meta.dirname, '..', '..');
const snippet = path.join(root, 'packs', 'expo-to-swiftui', 'snippets', 'RNRounding.swift');
const copies = ['streakly-swiftui', 'driftnote-swiftui'].map((e) =>
  path.join(root, 'examples', e, 'Sources', 'RNRounding.swift'),
);
const main = path.join(root, 'test', 'fixtures', 'swift', 'rounding', 'main.swift');

const swiftc = (() => {
  const r = spawnSync('swiftc', ['--version'], { encoding: 'utf8' });
  return r.status === 0 ? 'swiftc' : null;
})();

describe('expo-to-swiftui text rounding (rule text.11)', () => {
  for (const copy of copies) {
    it(`${path.relative(root, copy)} equals the pack snippet`, () => {
      assert.equal(fs.readFileSync(copy, 'utf8'), fs.readFileSync(snippet, 'utf8'));
    });
  }

  it('each port declares the rounding of its original React Native version', () => {
    const decl = (e: string) =>
      fs
        .readFileSync(path.join(root, 'examples', e, 'Sources', 'App.swift'), 'utf8')
        .match(/let rnTextRounding: RNTextRounding = \.(\w+)/)?.[1];
    assert.equal(decl('streakly-swiftui'), 'epsilon'); // react-native 0.88.1
    assert.equal(decl('driftnote-swiftui'), 'plain'); // react-native 0.81.5
  });

  it('the snippet adds the epsilon in points, before scaling (source check)', () => {
    const s = fs.readFileSync(snippet, 'utf8');
    assert.match(s, /case \.epsilon: return \(\(v \+ 0\.001\) \* scale\)\.rounded\(\.up\) \/ scale/);
    assert.doesNotMatch(s, /v \* scale - 0\.001\)\.rounded\(\.up\) \/ scale \}$/m);
  });

  it('compiled: rnCeil gives the pixels React Native gives', {
    skip: swiftc ? false : 'swiftc not installed',
  }, () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-swift-rounding-'));
    try {
      const bin = path.join(dir, 'rounding');
      execFileSync('swiftc', ['-O', snippet, main, '-o', bin], { stdio: 'pipe' });
      const out = new Map<string, number>(
        execFileSync(bin, { encoding: 'utf8' })
          .trim()
          .split('\n')
          .map((l) => {
            const [mode, pt, px] = l.split(' ');
            return [`${mode} ${Number(pt)}`, Number(px)];
          }),
      );
      const expect: [string, number][] = [
        // react-native 0.88.1 TextLayoutManagerTest.cpp
        ['epsilon 20', 61],
        ['epsilon 20.1', 61],
        // Streakly chevron, lineHeight 24 (original capture: 73 px)
        ['epsilon 24', 73],
        ['epsilon 23.9993', 73],
        ['epsilon 26', 79],
        ['epsilon 19.9', 60],
        ['epsilon 0', 1],
        // react-native 0.81.5: ceil(size * scale) / scale
        ['plain 20', 60],
        ['plain 20.1', 61],
        ['plain 24', 72],
        ['plain 23.9993', 72],
        ['plain 26', 78],
        ['plain 19.9', 60],
        ['plain 0', 0],
        ['default 24', 73],
        ['round 10.8333', 32],
      ];
      for (const [k, px] of expect) assert.equal(out.get(k), px, k);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
