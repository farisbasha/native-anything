import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

// The Compose pack ships its layout and text helpers as snippets; the Streakly example compiles a copy
// with a package line on top. They must stay identical (the copy is what the proof was measured with).
const root = path.resolve(import.meta.dirname, '..', '..');
const snippets = path.join(root, 'packs', 'expo-to-compose', 'snippets');
const example = path.join(
  root,
  'examples',
  'streakly-compose',
  'app',
  'src',
  'main',
  'kotlin',
  'dev',
  'rewriteanything',
  'streakly',
);

describe('expo-to-compose snippets', () => {
  for (const name of ['RNLayout.kt', 'RNText.kt', 'RNTextInput.kt']) {
    it(`${name} in the pack equals the copy the Streakly port builds`, () => {
      const snippet = fs.readFileSync(path.join(snippets, name), 'utf8');
      const copy = fs.readFileSync(path.join(example, name), 'utf8');
      assert.equal(copy, `package dev.rewriteanything.streakly\n\n${snippet}`);
    });
  }

  it('the layout helper rounds the way Yoga does (documented constants)', () => {
    const kt = fs.readFileSync(path.join(snippets, 'RNLayout.kt'), 'utf8');
    assert.match(kt, /floor\(px \+ 0\.5f \+ 0\.0001f\)/);
    assert.match(kt, /fun rnRoundText/);
  });

  it('the text helper sets the flags React Native sets', () => {
    const kt = fs.readFileSync(path.join(snippets, 'RNText.kt'), 'utf8');
    for (const needle of [
      'isSubpixelText = true',
      'isLinearText = true',
      'setIncludePad(true)',
      'HYPHENATION_FREQUENCY_NONE',
    ]) {
      assert.ok(kt.includes(needle), needle);
    }
  });
});
