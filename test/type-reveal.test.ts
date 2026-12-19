import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';

import { planReveal } from '../src/modes/app/drivers/android/flow-target.js';
import { findChrome, PROFILES, serveStatic, WebSession } from '../src/modes/app/drivers/web/capture.js';

/**
 * Before typing, both sides bring the field into view the same way: not at all when it is fully visible, else scrolled so its centre is at
 * the centre of the visible area (what Chrome's `focus()` does: scroll into view if needed, centred). Eleventh sample, transactions-no-match
 * (run 50406888222): the web centred the search field (y 396.5), the Android capture swiped 40 % of the screen at a time until the field
 * was inside the edges (y 661.2), and every item below moved by 264.7 dp.
 */
const view = { top: 24, bottom: 832, scale: 2.8125 };
const field = (y: number, h = 40) => ({ x: 20, y, w: 300, h });

describe('Android: how far to scroll before typing', () => {
  it('a field fully in view is not scrolled', () => {
    assert.equal(planReveal(field(400), view), 0);
    assert.equal(planReveal(field(30), view), 0);
  });
  it('a field below or above the visible area is scrolled to the centre of it, in dp', () => {
    // centre of the field 1220, centre of the visible area 428: the content moves up by 792
    assert.equal(planReveal(field(1200), view), 792);
    assert.equal(planReveal(field(-300), view), -708);
  });
  it('a field cut by an edge counts as not in view', () => {
    assert.equal(planReveal(field(810), view), 402);
  });
});

const repo = path.resolve(import.meta.dirname, '../..');
const chrome = (() => {
  try {
    return findChrome();
  } catch {
    return null;
  }
})();

describe('web: typing into a field brings it into view as Chrome focus() does', {
  skip: chrome ? false : 'Chrome not installed',
}, () => {
  it('centres a field below the fold, leaves a visible one where it is', async () => {
    const srv = await serveStatic(path.join(repo, 'test/fixtures/web'));
    try {
      const s = await WebSession.open({ profile: PROFILES['android-emulator-34'] });
      try {
        await s.goto(`${srv.url}/reveal.html`);
        await s.type('#top', 'a');
        assert.equal(await s.eval<number>('window.scrollY'), 0, 'a visible field is not scrolled to');
        await s.type('#far', 'b');
        const r = await s.eval<{ c: number; h: number }>(
          '(() => { const r = document.getElementById("far").getBoundingClientRect(); return { c: r.top + r.height / 2, h: innerHeight }; })()',
        );
        assert.ok(Math.abs(r.c - r.h / 2) <= 1, `centre ${r.c} of ${r.h}`);
      } finally {
        await s.close();
      }
    } finally {
      await srv.close();
    }
  });
});
