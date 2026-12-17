import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { findChrome } from '../src/modes/app/drivers/web/capture.js';
import { captureFlow } from '../src/modes/app/drivers/web/flow.js';

describe('web flow: JavaScript dialogs (Chrome)', () => {
  const haveChrome = (() => {
    try {
      return Boolean(findChrome());
    } catch {
      return false;
    }
  })();
  it('accepts alert, confirm and prompt like a person clicking OK, and records them in the page log', {
    skip: haveChrome ? false : 'no Chrome on this machine',
    timeout: 120_000,
  }, async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-dialog-'));
    // the jQuery way: an alert after saving, a confirm before deleting (the row goes only when OK), a prompt with a default
    fs.writeFileSync(
      path.join(dir, 'index.html'),
      `<!doctype html><title>t</title><ul><li id="row">row 3</li></ul><button id="save">Save</button><button id="del">Delete</button><button id="ask">Ask</button><p id="out"></p>
<script>
document.getElementById('save').onclick = () => { alert('Saved successfully...'); document.getElementById('out').textContent = 'after alert'; };
document.getElementById('del').onclick = () => { if (confirm('Are you sure? Deleting 3')) document.getElementById('row').remove(); };
document.getElementById('ask').onclick = () => { document.getElementById('out').textContent = 'answer ' + prompt('Name?', 'Ada'); };
</script>`,
    );
    const out = path.join(dir, 'out');
    try {
      const trees = await captureFlow({
        target: dir,
        outDir: out,
        device: 'desktop-1280',
        console: true,
        flow: {
          states: [
            { name: 'saved', actions: [{ tap: 'Save' }] },
            { name: 'deleted', actions: [{ tap: 'Delete' }] },
            { name: 'asked', actions: [{ tap: 'Ask' }] },
          ],
        },
      });
      const texts = (t: { items: { text: string }[] }) => t.items.map((i) => i.text).filter(Boolean);
      assert.ok(texts(trees.saved).includes('after alert'), texts(trees.saved).join(' | '));
      assert.ok(!texts(trees.deleted).includes('row 3'), 'confirm answered OK: the row is gone');
      assert.ok(texts(trees.asked).includes('answer Ada'), texts(trees.asked).join(' | '));
      const log = (s: string) => JSON.parse(fs.readFileSync(path.join(out, `${s}.page.json`), 'utf8'));
      assert.deepEqual(log('saved').dialogs, [{ type: 'alert', message: 'Saved successfully...' }]);
      assert.deepEqual(log('deleted').dialogs, [{ type: 'confirm', message: 'Are you sure? Deleting 3' }]);
      assert.deepEqual(log('asked').dialogs, [{ type: 'prompt', message: 'Name?' }]);
      assert.deepEqual(log('saved').messages, []);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
