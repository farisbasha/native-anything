import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { findChrome, PROFILES, serveStatic, WebSession } from '../src/modes/app/drivers/web/capture.js';

const chrome = (() => {
  try {
    return findChrome();
  } catch {
    return null;
  }
})();

/**
 * The content of a closed `<details>` is not drawn (Chrome hides it with `content-visibility: hidden`), but its elements still report
 * layout boxes, so the web driver listed them: the ninth sample's dashboard listed the rows of a closed chart-data table (PORT-LOG of
 * examples/admincore-expo, "A closed <details> is in the web tree"). Only what is rendered is listed: the summary of a closed details, and
 * everything of an open one.
 */
describe('web driver: a closed <details> lists its summary only', {
  skip: chrome ? false : 'Chrome not installed',
}, () => {
  it('leaves out the content of a closed details and keeps an open one', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-web-details-'));
    fs.writeFileSync(
      path.join(dir, 'index.html'),
      `<!doctype html><body style="font:16px/24px sans-serif">
<details><summary>View chart data</summary><table><tr><th>Joined</th><th>Users</th></tr><tr><td>Feb 20</td><td>3</td></tr></table></details>
<details open><summary>Open one</summary><p>Visible row</p></details>
<p>After</p>
</body>`,
    );
    const srv = await serveStatic(dir);
    const s = await WebSession.open({ profile: PROFILES['galaxy-a22-5g'] });
    try {
      await s.goto(srv.url);
      const texts = (await s.tree()).items.map((i) => i.text || i.name).filter(Boolean);
      assert.ok(texts.includes('View chart data'), texts.join(' | '));
      for (const hidden of ['Joined', 'Users', 'Feb 20', '3'])
        assert.ok(!texts.includes(hidden), `${hidden} is not drawn`);
      for (const shown of ['Open one', 'Visible row', 'After'])
        assert.ok(texts.includes(shown), `${shown} is drawn`);
    } finally {
      await s.close();
      await srv.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
