import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { compareFrames, extractElements } from '../src/modes/app/comparators/frames.js';

const tree = (hint: string, text = '') => ({
  attributes: { bounds: '[0,0][400,800]' },
  children: [
    { attributes: { text: 'NAME', bounds: '[34,260][359,280]' } },
    { attributes: { text, accessibilityText: '', hintText: hint, bounds: '[34,292][359,340]' } },
  ],
});
const f = { topPt: 0, bottomPt: 800 };

describe('extractElements: an empty text field is named by its placeholder (iOS hintText, #469)', () => {
  it('reads hintText when the field has no text', () => {
    assert.deepEqual(
      extractElements(tree('e.g. Drink water'), f).map((e) => e.label),
      ['NAME', 'e.g. Drink water'],
    );
  });
  it('marks the placeholder, never a field with text', () => {
    assert.equal(extractElements(tree('e.g. Drink water'), f)[1].placeholder, true);
    assert.equal(extractElements(tree('e.g. Drink water', 'Water'), f)[1].placeholder, undefined);
  });
  it('keeps the typed text over the placeholder', () => {
    assert.deepEqual(
      extractElements(tree('e.g. Drink water', 'Water'), f).map((e) => e.label),
      ['NAME', 'Water'],
    );
  });
  it('a changed placeholder is a missing element of the original', () => {
    const r = compareFrames(
      extractElements(tree('e.g. Drink water'), f),
      extractElements(tree('e.g. Read'), f),
      2,
    );
    assert.equal(r.missing, 1);
    assert.deepEqual(r.extra, ['e.g. Read']);
  });
});

describe('self-test fixture: placeholders in the gating set (#514), out for the reported-only line', () => {
  it('keeps them by default and leaves them out on request', async () => {
    const { loadFixture } = await import('../src/modes/app/selftest/fixture.js');
    const dir = new URL('../../examples/streakly-swiftui/trust', import.meta.url).pathname;
    const count = (fx: ReturnType<typeof loadFixture>) =>
      fx.screens.reduce((n, s) => n + s.originalEls.filter((e) => e.placeholder).length, 0);
    assert.ok(count(loadFixture(dir)) > 0);
    assert.equal(count(loadFixture(dir, { placeholders: false })), 0);
  });
});
