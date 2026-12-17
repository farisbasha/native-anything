import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { contentTop, statusBarBottom, waitForInsets } from '../src/modes/app/drivers/android/insets.js';
import { parseUiDump } from '../src/modes/app/drivers/android/uidump.js';
import { parseFlow } from '../src/modes/app/flows/spec.js';

// Lines in the format of AOSP android-14 InsetsSource.dump().
const DUMPSYS = [
  'WINDOW MANAGER WINDOWS (dumpsys window windows)',
  '      InsetsSource id=3 type=navigationBars frame=[0,1857][1080,1920] visible=true flags= insetsRoundedCornerFrame=false',
  '      InsetsSource id=5 type=statusBars frame=[0,0][1080,63] visible=true flags= insetsRoundedCornerFrame=false',
  '      InsetsSource id=9 type=ime frame=[0,0][0,0] visible=false flags= insetsRoundedCornerFrame=false',
].join('\n');

const dump = (top: number) =>
  `<hierarchy><node class="android.widget.FrameLayout" bounds="[0,0][1080,1920]"><node resource-id="android:id/content" class="android.widget.FrameLayout" bounds="[0,${top}][1080,1857]"/></node></hierarchy>`;

/** A clock that advances by the waited time, so the timeout is tested without sleeping. */
function clock() {
  let t = 0;
  return {
    now: () => t,
    wait: async (ms: number) => {
      t += ms;
    },
  };
}

describe('flow settle: system-bar insets', () => {
  it('reads the status bar bottom the system reports, and nothing when it is hidden', () => {
    assert.equal(statusBarBottom(DUMPSYS), 63);
    assert.equal(statusBarBottom(DUMPSYS.replace('[1080,63] visible=true', '[1080,63] visible=false')), null);
    assert.equal(statusBarBottom(''), null);
  });

  it("reads the content root's top from a uiautomator dump", () => {
    assert.equal(contentTop(parseUiDump(dump(63))), 63);
    assert.equal(
      contentTop(parseUiDump('<hierarchy><node class="x" bounds="[0,0][1,1]"/></hierarchy>')),
      null,
    );
  });

  it('settles at once when the content already starts below the status bar', async () => {
    const c = clock();
    let reads = 0;
    const r = await waitForInsets(
      {
        statusBar: async () => 63,
        contentTop: async () => {
          reads++;
          return 63;
        },
      },
      { wait: c.wait, now: c.now },
    );
    assert.deepEqual([r.settled, r.contentTop, reads], [true, 63, 1]);
  });

  it('waits while the content sits under the status bar, then settles', async () => {
    const c = clock();
    const tops = [0, 0, 63];
    const r = await waitForInsets(
      { statusBar: async () => 63, contentTop: async () => tops.shift() ?? 63 },
      { wait: c.wait, now: c.now, pollMs: 300 },
    );
    assert.deepEqual([r.settled, r.contentTop, r.ms], [true, 63, 600]);
  });

  it('gives up after the timeout and says the window did not settle', async () => {
    const c = clock();
    const r = await waitForInsets(
      { statusBar: async () => 63, contentTop: async () => 0 },
      { wait: c.wait, now: c.now, timeoutMs: 3000, pollMs: 300 },
    );
    assert.equal(r.settled, false);
    assert.equal(r.contentTop, 0);
    assert.ok(r.ms >= 3000);
  });

  it('has nothing to wait for without a status bar or a content root', async () => {
    const c = clock();
    assert.equal(
      (await waitForInsets({ statusBar: async () => null, contentTop: async () => 0 }, c)).settled,
      true,
    );
    assert.equal(
      (await waitForInsets({ statusBar: async () => 63, contentTop: async () => null }, c)).settled,
      true,
    );
  });

  it('takes the condition from the Maestro tags of the flow header, and only from known tags', () => {
    const body = '---\n- launchApp\n- takeScreenshot: 01-a\n';
    assert.deepEqual(parseFlow(`appId: a\ntags:\n  - rwa-settle-insets\n  - smoke\n${body}`).settle, [
      'insets',
    ]);
    assert.deepEqual(parseFlow(`appId: a\ntags: [smoke]\n${body}`).settle, []);
    assert.deepEqual(parseFlow(`appId: a\n${body}`).settle, []);
  });
});
