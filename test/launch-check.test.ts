import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { launchRoutes, opensVerdict } from '../src/modes/app/drivers/android/launch-check.js';

/**
 * The porter's own launch step (before a registered run): every route the registration names is opened on the emulator, and the record says
 * whether it opened. Ninth sample (run 50148417059): every launch showed Expo Router's "Unmatched Route", which `tsc` and a bundle export do not
 * see; the registered run spent its time on a port that did not open.
 */
describe('port launch step: which routes, and did each open', () => {
  it('lists every distinct start route of the flow once, the flow default first', () => {
    const flow = {
      start: '/',
      states: [
        { name: 'a' },
        { name: 'b', start: '/users' },
        { name: 'c', start: '/users', actions: [{ tap: 'Add' }] },
        { name: 'd', start: '/settings' },
      ],
    };
    assert.deepEqual(launchRoutes(flow), ['/', '/users', '/settings']);
    assert.deepEqual(launchRoutes({ states: [{ name: 'x', start: '/p' }] }), ['/p']);
    assert.deepEqual(launchRoutes({ states: [{ name: 'x' }] }), ['/']);
  });

  it('opens: the app settled, answered, and shows neither a not-found nor an error screen', () => {
    assert.deepEqual(opensVerdict({ settled: true, texts: ['Choose a demo account', 'Viewer'], log: '' }), {
      opens: true,
    });
    assert.deepEqual(opensVerdict({ settled: false, texts: [], log: '' }), {
      opens: false,
      reason: 'did not settle (the app did not come up or did not answer)',
    });
    const unmatched = opensVerdict({
      settled: true,
      texts: ['Unmatched Route', 'Page could not be found.'],
      log: '',
    });
    assert.equal(unmatched.opens, false);
    assert.match(unmatched.reason ?? '', /not found/i);
    const red = opensVerdict({
      settled: true,
      texts: ['Render Error', 'undefined is not a function'],
      log: '',
    });
    assert.equal(red.opens, false);
    assert.match(red.reason ?? '', /error screen/i);
    const js = opensVerdict({
      settled: true,
      texts: ['Home'],
      log: 'E ReactNativeJS: TypeError: x is undefined',
    });
    assert.equal(js.opens, false);
    assert.match(js.reason ?? '', /JavaScript error/);
  });
});
