import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { planTap } from '../src/modes/app/drivers/android/flow-target.js';
import type { TreeItem } from '../src/modes/app/structural/types.js';

/**
 * The Android capture reaches a state the way the web driver does: by the accessible name, on the control the app itself declares,
 * brought into view first. Eighth sample (run 50081006297, diagnostic run 50095674841): a link drawn as a pressable Text is a control in
 * the in-app tree but not `clickable` for uiautomator ("Ananya Sharma", "INV-0001"), and a button below the fold ("🗑️ Reset all data")
 * was never scrolled to, while the web driver clicked both.
 */
const item = (name: string, y: number, extra: Partial<TreeItem> = {}): TreeItem => ({
  id: name,
  role: 'button',
  name,
  text: '',
  rect: { x: 20, y, w: 120, h: 36 },
  depth: 1,
  interactive: true,
  ...extra,
});
const view = { top: 24, bottom: 832, scale: 2.8125 };

describe('Android flow: which control a tap goes to', () => {
  it('taps the control the in-app tree lists, at its centre in pixels', () => {
    const p = planTap([item('Ananya Sharma', 400, { role: 'link' })], 'Ananya Sharma', 0, view);
    assert.deepEqual(p, { tap: [Math.round(80 * 2.8125), Math.round(418 * 2.8125)] });
  });

  it('an exact name wins over a longer name that contains it', () => {
    const p = planTap([item('+ Add customer', 200), item('Add customer', 600)], 'Add customer', 0, view);
    assert.deepEqual(p, { tap: [Math.round(80 * 2.8125), Math.round(618 * 2.8125)] });
  });

  it('matches a name with or without an emoji variation selector', () => {
    assert.ok('tap' in planTap([item('🗑 Reset all data', 300)], '🗑️ Reset all data', 0, view));
    assert.ok('tap' in planTap([item('🗑️ Reset all data', 300)], '🗑 Reset all data', 0, view));
  });

  it('a control below the visible area is scrolled to first; above it, the other way', () => {
    assert.deepEqual(planTap([item('🗑️ Reset all data', 1700)], '🗑️ Reset all data', 0, view), {
      scroll: 'down',
    });
    assert.deepEqual(planTap([item('Back', -300)], 'Back', 0, view), { scroll: 'up' });
    // partly cut by the edge: not a safe tap either
    assert.deepEqual(planTap([item('Save', 820)], 'Save', 0, view), { scroll: 'down' });
  });

  it('only controls count, and a miss names the controls there are', () => {
    const p = planTap(
      [item('Title', 100, { interactive: false, role: 'text' }), item('Save', 300)],
      'Title',
      0,
      view,
    );
    assert.ok('error' in p);
    assert.match((p as { error: string }).error, /nothing with "Title"; candidates: Save/);
  });

  it('picks the nth match', () => {
    const p = planTap([item('Edit', 200), item('Edit', 500)], 'Edit', 1, view);
    assert.deepEqual(p, { tap: [Math.round(80 * 2.8125), Math.round(518 * 2.8125)] });
  });
});
