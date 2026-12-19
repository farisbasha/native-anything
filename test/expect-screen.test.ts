import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  ensureExpectedScreen,
  missingExpected,
  onScreenSummary,
} from '../src/modes/app/drivers/ios/expect-screen.js';

// Maestro hierarchy shape: a full-screen root, then labelled nodes with bounds in pt.
const node = (label: string, y: number) => ({
  attributes: { accessibilityText: label, bounds: `[20,${y}][373,${y + 40}]` },
});
const tree = (...labels: string[]) => ({
  attributes: { accessibilityText: '', bounds: '[0,0][393,852]' },
  children: labels.map((l, i) => node(l, 100 + i * 50)),
});
// The Today screen, which a capture of the New habit sheet once showed instead (iOS run 50395991133).
const today = tree('Today', '40%\n2 of 5 done', 'New habit', 'Today\nTab 1 of 2');
const sheet = tree('New habit', 'Name\ne.g. Stretch for 10 minutes', 'Icon', 'Color');

describe('expected screen (iOS capture)', () => {
  it('matches exact labels, lines of a merged label and /regex/', () => {
    assert.deepEqual(missingExpected(sheet, ['Icon', 'Name', '/^Colou?r$/']), []);
    assert.deepEqual(missingExpected(today, ['Icon', 'Name', 'New habit']), ['Icon', 'Name']);
  });

  it('a label shared by both screens does not identify one (the FAB is "New habit" on Today too)', () => {
    assert.deepEqual(missingExpected(today, ['New habit']), []);
  });

  it('no expect: nothing is read', async () => {
    let reads = 0;
    const r = await ensureExpectedScreen(
      undefined,
      { screen: 'new', side: 'native' },
      {
        read: async () => {
          reads++;
          return sheet;
        },
        reopen: async () => {},
      },
    );
    assert.deepEqual(r, { reopened: false });
    assert.equal(reads, 0);
  });

  it('the right screen passes on the first read', async () => {
    const saved: number[] = [];
    const r = await ensureExpectedScreen(
      ['Icon', 'Color'],
      { screen: 'new', side: 'native' },
      {
        read: async () => sheet,
        reopen: async () => assert.fail('must not reopen'),
        save: (_t, n) => saved.push(n),
      },
    );
    assert.deepEqual(r, { reopened: false });
    assert.deepEqual(saved, [1]);
  });

  it('a wrong screen is opened once more, and passes when the second try shows it', async () => {
    const shown = [today, sheet];
    let reopens = 0;
    const warnings: string[] = [];
    const r = await ensureExpectedScreen(
      ['Icon', 'Color'],
      { screen: 'new', side: 'native' },
      {
        read: async () => shown.shift(),
        reopen: async () => {
          reopens++;
        },
        warn: (m) => warnings.push(m),
      },
    );
    assert.deepEqual(r, { reopened: true });
    assert.equal(reopens, 1);
    assert.match(
      warnings[0],
      /native new: not the expected screen \(missing "Icon", "Color"; on screen: "Today"/,
    );
  });

  it('a wrong screen twice fails the capture and names what was on screen', async () => {
    const saved: number[] = [];
    await assert.rejects(
      ensureExpectedScreen(
        ['Icon'],
        { screen: 'new', side: 'native' },
        {
          read: async () => today,
          reopen: async () => {},
          save: (_t, n) => saved.push(n),
        },
      ),
      /^Error: capture failed: native new is not the expected screen after opening it twice: missing "Icon"; on screen: "Today", "40%", "New habit", "Today"$/,
    );
    assert.deepEqual(saved, [1, 2]);
  });

  it('summarises a long screen and an empty one', () => {
    assert.match(onScreenSummary(tree('a', 'b', 'c'), 2), /^"a", "b" and 1 more$/);
    assert.equal(onScreenSummary(tree()), 'no labelled element');
  });
});
